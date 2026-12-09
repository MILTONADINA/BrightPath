//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'dunning_settings_dto.g.dart';

/// DunningSettingsDto
///
/// Properties:
/// * [enabled] - Whether dunning automation is enabled
/// * [firstReminderDays] - Days after due date to send the first reminder
/// * [secondReminderDays] - Days after due date to send the second reminder
/// * [finalNoticeDays] - Days after due date to send the final notice
/// * [autoSuspendDays] - Days after due date to auto-suspend the subscription
/// * [emailEnabled] - Send dunning notifications by email
/// * [smsEnabled] - Send dunning notifications by SMS
/// * [inAppEnabled] - Send dunning notifications in-app
@BuiltValue()
abstract class DunningSettingsDto
    implements Built<DunningSettingsDto, DunningSettingsDtoBuilder> {
  /// Whether dunning automation is enabled
  @BuiltValueField(wireName: r'enabled')
  bool get enabled;

  /// Days after due date to send the first reminder
  @BuiltValueField(wireName: r'firstReminderDays')
  num get firstReminderDays;

  /// Days after due date to send the second reminder
  @BuiltValueField(wireName: r'secondReminderDays')
  num get secondReminderDays;

  /// Days after due date to send the final notice
  @BuiltValueField(wireName: r'finalNoticeDays')
  num get finalNoticeDays;

  /// Days after due date to auto-suspend the subscription
  @BuiltValueField(wireName: r'autoSuspendDays')
  num get autoSuspendDays;

  /// Send dunning notifications by email
  @BuiltValueField(wireName: r'emailEnabled')
  bool get emailEnabled;

  /// Send dunning notifications by SMS
  @BuiltValueField(wireName: r'smsEnabled')
  bool get smsEnabled;

  /// Send dunning notifications in-app
  @BuiltValueField(wireName: r'inAppEnabled')
  bool get inAppEnabled;

  DunningSettingsDto._();

  factory DunningSettingsDto([void updates(DunningSettingsDtoBuilder b)]) =
      _$DunningSettingsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DunningSettingsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DunningSettingsDto> get serializer =>
      _$DunningSettingsDtoSerializer();
}

class _$DunningSettingsDtoSerializer
    implements PrimitiveSerializer<DunningSettingsDto> {
  @override
  final Iterable<Type> types = const [DunningSettingsDto, _$DunningSettingsDto];

  @override
  final String wireName = r'DunningSettingsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DunningSettingsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'enabled';
    yield serializers.serialize(
      object.enabled,
      specifiedType: const FullType(bool),
    );
    yield r'firstReminderDays';
    yield serializers.serialize(
      object.firstReminderDays,
      specifiedType: const FullType(num),
    );
    yield r'secondReminderDays';
    yield serializers.serialize(
      object.secondReminderDays,
      specifiedType: const FullType(num),
    );
    yield r'finalNoticeDays';
    yield serializers.serialize(
      object.finalNoticeDays,
      specifiedType: const FullType(num),
    );
    yield r'autoSuspendDays';
    yield serializers.serialize(
      object.autoSuspendDays,
      specifiedType: const FullType(num),
    );
    yield r'emailEnabled';
    yield serializers.serialize(
      object.emailEnabled,
      specifiedType: const FullType(bool),
    );
    yield r'smsEnabled';
    yield serializers.serialize(
      object.smsEnabled,
      specifiedType: const FullType(bool),
    );
    yield r'inAppEnabled';
    yield serializers.serialize(
      object.inAppEnabled,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    DunningSettingsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(
      serializers,
      object,
      specifiedType: specifiedType,
    ).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required DunningSettingsDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'enabled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.enabled = valueDes;
          break;
        case r'firstReminderDays':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.firstReminderDays = valueDes;
          break;
        case r'secondReminderDays':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.secondReminderDays = valueDes;
          break;
        case r'finalNoticeDays':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.finalNoticeDays = valueDes;
          break;
        case r'autoSuspendDays':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.autoSuspendDays = valueDes;
          break;
        case r'emailEnabled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.emailEnabled = valueDes;
          break;
        case r'smsEnabled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.smsEnabled = valueDes;
          break;
        case r'inAppEnabled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.inAppEnabled = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DunningSettingsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DunningSettingsDtoBuilder();
    final serializedList = (serialized as Iterable<Object?>).toList();
    final unhandled = <Object?>[];
    _deserializeProperties(
      serializers,
      serialized,
      specifiedType: specifiedType,
      serializedList: serializedList,
      unhandled: unhandled,
      result: result,
    );
    return result.build();
  }
}
