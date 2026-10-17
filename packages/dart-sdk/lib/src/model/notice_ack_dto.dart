//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'notice_ack_dto.g.dart';

/// NoticeAckDto
///
/// Properties:
/// * [kind]
/// * [intentId] - Client-generated intent id: a retry of the same intent returns the committed result
@BuiltValue()
abstract class NoticeAckDto
    implements Built<NoticeAckDto, NoticeAckDtoBuilder> {
  @BuiltValueField(wireName: r'kind')
  NoticeAckDtoKindEnum get kind;
  // enum kindEnum {  NOTICE,  ACCEPTANCE,  };

  /// Client-generated intent id: a retry of the same intent returns the committed result
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  NoticeAckDto._();

  factory NoticeAckDto([void updates(NoticeAckDtoBuilder b)]) = _$NoticeAckDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(NoticeAckDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<NoticeAckDto> get serializer => _$NoticeAckDtoSerializer();
}

class _$NoticeAckDtoSerializer implements PrimitiveSerializer<NoticeAckDto> {
  @override
  final Iterable<Type> types = const [NoticeAckDto, _$NoticeAckDto];

  @override
  final String wireName = r'NoticeAckDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    NoticeAckDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(NoticeAckDtoKindEnum),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    NoticeAckDto object, {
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
    required NoticeAckDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'kind':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(NoticeAckDtoKindEnum),
          ) as NoticeAckDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  NoticeAckDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = NoticeAckDtoBuilder();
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

class NoticeAckDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'NOTICE')
  static const NoticeAckDtoKindEnum NOTICE = _$noticeAckDtoKindEnum_NOTICE;
  @BuiltValueEnumConst(wireName: r'ACCEPTANCE')
  static const NoticeAckDtoKindEnum ACCEPTANCE =
      _$noticeAckDtoKindEnum_ACCEPTANCE;

  static Serializer<NoticeAckDtoKindEnum> get serializer =>
      _$noticeAckDtoKindEnumSerializer;

  const NoticeAckDtoKindEnum._(String name) : super(name);

  static BuiltSet<NoticeAckDtoKindEnum> get values =>
      _$noticeAckDtoKindEnumValues;
  static NoticeAckDtoKindEnum valueOf(String name) =>
      _$noticeAckDtoKindEnumValueOf(name);
}
