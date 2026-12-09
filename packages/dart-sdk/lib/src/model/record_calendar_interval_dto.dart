//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_calendar_interval_dto.g.dart';

/// RecordCalendarIntervalDto
///
/// Properties:
/// * [intentId] - Idempotency key
/// * [kind] - Interval kind
/// * [startsAt] - Start instant with explicit offset or Z
/// * [endsAt] - End instant with explicit offset or Z
@BuiltValue()
abstract class RecordCalendarIntervalDto
    implements
        Built<RecordCalendarIntervalDto, RecordCalendarIntervalDtoBuilder> {
  /// Idempotency key
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Interval kind
  @BuiltValueField(wireName: r'kind')
  RecordCalendarIntervalDtoKindEnum get kind;
  // enum kindEnum {  defence,  deadline,  };

  /// Start instant with explicit offset or Z
  @BuiltValueField(wireName: r'starts_at')
  String get startsAt;

  /// End instant with explicit offset or Z
  @BuiltValueField(wireName: r'ends_at')
  String get endsAt;

  RecordCalendarIntervalDto._();

  factory RecordCalendarIntervalDto([
    void updates(RecordCalendarIntervalDtoBuilder b),
  ]) = _$RecordCalendarIntervalDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordCalendarIntervalDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordCalendarIntervalDto> get serializer =>
      _$RecordCalendarIntervalDtoSerializer();
}

class _$RecordCalendarIntervalDtoSerializer
    implements PrimitiveSerializer<RecordCalendarIntervalDto> {
  @override
  final Iterable<Type> types = const [
    RecordCalendarIntervalDto,
    _$RecordCalendarIntervalDto,
  ];

  @override
  final String wireName = r'RecordCalendarIntervalDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordCalendarIntervalDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(RecordCalendarIntervalDtoKindEnum),
    );
    yield r'starts_at';
    yield serializers.serialize(
      object.startsAt,
      specifiedType: const FullType(String),
    );
    yield r'ends_at';
    yield serializers.serialize(
      object.endsAt,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordCalendarIntervalDto object, {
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
    required RecordCalendarIntervalDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordCalendarIntervalDtoKindEnum,
                    ),
                  )
                  as RecordCalendarIntervalDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'starts_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.startsAt = valueDes;
          break;
        case r'ends_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.endsAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordCalendarIntervalDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordCalendarIntervalDtoBuilder();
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

class RecordCalendarIntervalDtoKindEnum extends EnumClass {
  /// Interval kind
  @BuiltValueEnumConst(wireName: r'defence')
  static const RecordCalendarIntervalDtoKindEnum defence =
      _$recordCalendarIntervalDtoKindEnum_defence;

  /// Interval kind
  @BuiltValueEnumConst(wireName: r'deadline')
  static const RecordCalendarIntervalDtoKindEnum deadline =
      _$recordCalendarIntervalDtoKindEnum_deadline;

  static Serializer<RecordCalendarIntervalDtoKindEnum> get serializer =>
      _$recordCalendarIntervalDtoKindEnumSerializer;

  const RecordCalendarIntervalDtoKindEnum._(String name) : super(name);

  static BuiltSet<RecordCalendarIntervalDtoKindEnum> get values =>
      _$recordCalendarIntervalDtoKindEnumValues;
  static RecordCalendarIntervalDtoKindEnum valueOf(String name) =>
      _$recordCalendarIntervalDtoKindEnumValueOf(name);
}
