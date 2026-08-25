//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'save_maintenance_config_dto.g.dart';

/// SaveMaintenanceConfigDto
///
/// Properties:
/// * [enabled] - Whether maintenance mode is enabled
/// * [message] - Message to display during maintenance
/// * [scheduledStart] - Scheduled start time to auto-enable maintenance (ISO 8601)
/// * [scheduledEnd] - Scheduled end time to auto-disable maintenance (ISO 8601)
/// * [allowedIps] - IP addresses allowed to bypass maintenance mode while enabled
@BuiltValue()
abstract class SaveMaintenanceConfigDto
    implements
        Built<SaveMaintenanceConfigDto, SaveMaintenanceConfigDtoBuilder> {
  /// Whether maintenance mode is enabled
  @BuiltValueField(wireName: r'enabled')
  bool get enabled;

  /// Message to display during maintenance
  @BuiltValueField(wireName: r'message')
  String? get message;

  /// Scheduled start time to auto-enable maintenance (ISO 8601)
  @BuiltValueField(wireName: r'scheduled_start')
  String? get scheduledStart;

  /// Scheduled end time to auto-disable maintenance (ISO 8601)
  @BuiltValueField(wireName: r'scheduled_end')
  String? get scheduledEnd;

  /// IP addresses allowed to bypass maintenance mode while enabled
  @BuiltValueField(wireName: r'allowed_ips')
  BuiltList<String>? get allowedIps;

  SaveMaintenanceConfigDto._();

  factory SaveMaintenanceConfigDto([
    void updates(SaveMaintenanceConfigDtoBuilder b),
  ]) = _$SaveMaintenanceConfigDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SaveMaintenanceConfigDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SaveMaintenanceConfigDto> get serializer =>
      _$SaveMaintenanceConfigDtoSerializer();
}

class _$SaveMaintenanceConfigDtoSerializer
    implements PrimitiveSerializer<SaveMaintenanceConfigDto> {
  @override
  final Iterable<Type> types = const [
    SaveMaintenanceConfigDto,
    _$SaveMaintenanceConfigDto,
  ];

  @override
  final String wireName = r'SaveMaintenanceConfigDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SaveMaintenanceConfigDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'enabled';
    yield serializers.serialize(
      object.enabled,
      specifiedType: const FullType(bool),
    );
    if (object.message != null) {
      yield r'message';
      yield serializers.serialize(
        object.message,
        specifiedType: const FullType(String),
      );
    }
    if (object.scheduledStart != null) {
      yield r'scheduled_start';
      yield serializers.serialize(
        object.scheduledStart,
        specifiedType: const FullType(String),
      );
    }
    if (object.scheduledEnd != null) {
      yield r'scheduled_end';
      yield serializers.serialize(
        object.scheduledEnd,
        specifiedType: const FullType(String),
      );
    }
    if (object.allowedIps != null) {
      yield r'allowed_ips';
      yield serializers.serialize(
        object.allowedIps,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    SaveMaintenanceConfigDto object, {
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
    required SaveMaintenanceConfigDtoBuilder result,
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
        case r'message':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.message = valueDes;
          break;
        case r'scheduled_start':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.scheduledStart = valueDes;
          break;
        case r'scheduled_end':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.scheduledEnd = valueDes;
          break;
        case r'allowed_ips':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.allowedIps.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SaveMaintenanceConfigDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SaveMaintenanceConfigDtoBuilder();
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
