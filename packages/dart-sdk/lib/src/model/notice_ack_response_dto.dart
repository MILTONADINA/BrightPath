//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'notice_ack_response_dto.g.dart';

/// NoticeAckResponseDto
///
/// Properties:
/// * [id]
/// * [termVersionId]
/// * [kind]
/// * [replayed]
@BuiltValue()
abstract class NoticeAckResponseDto
    implements Built<NoticeAckResponseDto, NoticeAckResponseDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'term_version_id')
  String get termVersionId;

  @BuiltValueField(wireName: r'kind')
  NoticeAckResponseDtoKindEnum get kind;
  // enum kindEnum {  NOTICE,  ACCEPTANCE,  };

  @BuiltValueField(wireName: r'replayed')
  bool? get replayed;

  NoticeAckResponseDto._();

  factory NoticeAckResponseDto([void updates(NoticeAckResponseDtoBuilder b)]) =
      _$NoticeAckResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(NoticeAckResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<NoticeAckResponseDto> get serializer =>
      _$NoticeAckResponseDtoSerializer();
}

class _$NoticeAckResponseDtoSerializer
    implements PrimitiveSerializer<NoticeAckResponseDto> {
  @override
  final Iterable<Type> types = const [
    NoticeAckResponseDto,
    _$NoticeAckResponseDto,
  ];

  @override
  final String wireName = r'NoticeAckResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    NoticeAckResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'term_version_id';
    yield serializers.serialize(
      object.termVersionId,
      specifiedType: const FullType(String),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(NoticeAckResponseDtoKindEnum),
    );
    if (object.replayed != null) {
      yield r'replayed';
      yield serializers.serialize(
        object.replayed,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    NoticeAckResponseDto object, {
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
    required NoticeAckResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'term_version_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.termVersionId = valueDes;
          break;
        case r'kind':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(NoticeAckResponseDtoKindEnum),
          ) as NoticeAckResponseDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'replayed':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.replayed = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  NoticeAckResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = NoticeAckResponseDtoBuilder();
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

class NoticeAckResponseDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'NOTICE')
  static const NoticeAckResponseDtoKindEnum NOTICE =
      _$noticeAckResponseDtoKindEnum_NOTICE;
  @BuiltValueEnumConst(wireName: r'ACCEPTANCE')
  static const NoticeAckResponseDtoKindEnum ACCEPTANCE =
      _$noticeAckResponseDtoKindEnum_ACCEPTANCE;

  static Serializer<NoticeAckResponseDtoKindEnum> get serializer =>
      _$noticeAckResponseDtoKindEnumSerializer;

  const NoticeAckResponseDtoKindEnum._(String name) : super(name);

  static BuiltSet<NoticeAckResponseDtoKindEnum> get values =>
      _$noticeAckResponseDtoKindEnumValues;
  static NoticeAckResponseDtoKindEnum valueOf(String name) =>
      _$noticeAckResponseDtoKindEnumValueOf(name);
}
