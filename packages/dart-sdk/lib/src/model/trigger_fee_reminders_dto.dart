//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'trigger_fee_reminders_dto.g.dart';

/// TriggerFeeRemindersDto
///
/// Properties:
/// * [ruleId] - Restrict dispatch to a single rule; omit to run all active rules
@BuiltValue()
abstract class TriggerFeeRemindersDto
    implements Built<TriggerFeeRemindersDto, TriggerFeeRemindersDtoBuilder> {
  /// Restrict dispatch to a single rule; omit to run all active rules
  @BuiltValueField(wireName: r'ruleId')
  String? get ruleId;

  TriggerFeeRemindersDto._();

  factory TriggerFeeRemindersDto([
    void updates(TriggerFeeRemindersDtoBuilder b),
  ]) = _$TriggerFeeRemindersDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TriggerFeeRemindersDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TriggerFeeRemindersDto> get serializer =>
      _$TriggerFeeRemindersDtoSerializer();
}

class _$TriggerFeeRemindersDtoSerializer
    implements PrimitiveSerializer<TriggerFeeRemindersDto> {
  @override
  final Iterable<Type> types = const [
    TriggerFeeRemindersDto,
    _$TriggerFeeRemindersDto,
  ];

  @override
  final String wireName = r'TriggerFeeRemindersDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TriggerFeeRemindersDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.ruleId != null) {
      yield r'ruleId';
      yield serializers.serialize(
        object.ruleId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    TriggerFeeRemindersDto object, {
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
    required TriggerFeeRemindersDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'ruleId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.ruleId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TriggerFeeRemindersDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TriggerFeeRemindersDtoBuilder();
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
