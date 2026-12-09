//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'fee_reminder_log_cursor_item_dto.g.dart';

/// FeeReminderLogCursorItemDto
///
/// Properties:
/// * [id]
/// * [ruleId]
/// * [studentId]
/// * [sentAt]
/// * [channel]
/// * [status]
@BuiltValue()
abstract class FeeReminderLogCursorItemDto
    implements
        Built<FeeReminderLogCursorItemDto, FeeReminderLogCursorItemDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'rule_id')
  String? get ruleId;

  @BuiltValueField(wireName: r'student_id')
  String? get studentId;

  @BuiltValueField(wireName: r'sent_at')
  DateTime? get sentAt;

  @BuiltValueField(wireName: r'channel')
  String? get channel;

  @BuiltValueField(wireName: r'status')
  String get status;

  FeeReminderLogCursorItemDto._();

  factory FeeReminderLogCursorItemDto([
    void updates(FeeReminderLogCursorItemDtoBuilder b),
  ]) = _$FeeReminderLogCursorItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FeeReminderLogCursorItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FeeReminderLogCursorItemDto> get serializer =>
      _$FeeReminderLogCursorItemDtoSerializer();
}

class _$FeeReminderLogCursorItemDtoSerializer
    implements PrimitiveSerializer<FeeReminderLogCursorItemDto> {
  @override
  final Iterable<Type> types = const [
    FeeReminderLogCursorItemDto,
    _$FeeReminderLogCursorItemDto,
  ];

  @override
  final String wireName = r'FeeReminderLogCursorItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FeeReminderLogCursorItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'rule_id';
    yield object.ruleId == null
        ? null
        : serializers.serialize(
            object.ruleId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'student_id';
    yield object.studentId == null
        ? null
        : serializers.serialize(
            object.studentId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'sent_at';
    yield object.sentAt == null
        ? null
        : serializers.serialize(
            object.sentAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'channel';
    yield object.channel == null
        ? null
        : serializers.serialize(
            object.channel,
            specifiedType: const FullType.nullable(String),
          );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FeeReminderLogCursorItemDto object, {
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
    required FeeReminderLogCursorItemDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'rule_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.ruleId = valueDes;
          break;
        case r'student_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.studentId = valueDes;
          break;
        case r'sent_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.sentAt = valueDes;
          break;
        case r'channel':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.channel = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.status = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FeeReminderLogCursorItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FeeReminderLogCursorItemDtoBuilder();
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
