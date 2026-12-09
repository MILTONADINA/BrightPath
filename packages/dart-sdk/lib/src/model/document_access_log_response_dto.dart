//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'document_access_log_response_dto.g.dart';

/// DocumentAccessLogResponseDto
///
/// Properties:
/// * [id]
/// * [documentId]
/// * [userId]
/// * [action]
/// * [ipAddress]
/// * [createdAt]
@BuiltValue()
abstract class DocumentAccessLogResponseDto
    implements
        Built<
          DocumentAccessLogResponseDto,
          DocumentAccessLogResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'document_id')
  String get documentId;

  @BuiltValueField(wireName: r'user_id')
  String get userId;

  @BuiltValueField(wireName: r'action')
  DocumentAccessLogResponseDtoActionEnum get action;
  // enum actionEnum {  viewed,  downloaded,  shared,  deleted,  };

  @BuiltValueField(wireName: r'ip_address')
  String? get ipAddress;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  DocumentAccessLogResponseDto._();

  factory DocumentAccessLogResponseDto([
    void updates(DocumentAccessLogResponseDtoBuilder b),
  ]) = _$DocumentAccessLogResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DocumentAccessLogResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DocumentAccessLogResponseDto> get serializer =>
      _$DocumentAccessLogResponseDtoSerializer();
}

class _$DocumentAccessLogResponseDtoSerializer
    implements PrimitiveSerializer<DocumentAccessLogResponseDto> {
  @override
  final Iterable<Type> types = const [
    DocumentAccessLogResponseDto,
    _$DocumentAccessLogResponseDto,
  ];

  @override
  final String wireName = r'DocumentAccessLogResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DocumentAccessLogResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'document_id';
    yield serializers.serialize(
      object.documentId,
      specifiedType: const FullType(String),
    );
    yield r'user_id';
    yield serializers.serialize(
      object.userId,
      specifiedType: const FullType(String),
    );
    yield r'action';
    yield serializers.serialize(
      object.action,
      specifiedType: const FullType(DocumentAccessLogResponseDtoActionEnum),
    );
    if (object.ipAddress != null) {
      yield r'ip_address';
      yield serializers.serialize(
        object.ipAddress,
        specifiedType: const FullType.nullable(String),
      );
    }
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    DocumentAccessLogResponseDto object, {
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
    required DocumentAccessLogResponseDtoBuilder result,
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
        case r'document_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.documentId = valueDes;
          break;
        case r'user_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.userId = valueDes;
          break;
        case r'action':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      DocumentAccessLogResponseDtoActionEnum,
                    ),
                  )
                  as DocumentAccessLogResponseDtoActionEnum;
          result.action = valueDes;
          break;
        case r'ip_address':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.ipAddress = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DocumentAccessLogResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DocumentAccessLogResponseDtoBuilder();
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

class DocumentAccessLogResponseDtoActionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'viewed')
  static const DocumentAccessLogResponseDtoActionEnum viewed =
      _$documentAccessLogResponseDtoActionEnum_viewed;
  @BuiltValueEnumConst(wireName: r'downloaded')
  static const DocumentAccessLogResponseDtoActionEnum downloaded =
      _$documentAccessLogResponseDtoActionEnum_downloaded;
  @BuiltValueEnumConst(wireName: r'shared')
  static const DocumentAccessLogResponseDtoActionEnum shared =
      _$documentAccessLogResponseDtoActionEnum_shared;
  @BuiltValueEnumConst(wireName: r'deleted')
  static const DocumentAccessLogResponseDtoActionEnum deleted =
      _$documentAccessLogResponseDtoActionEnum_deleted;

  static Serializer<DocumentAccessLogResponseDtoActionEnum> get serializer =>
      _$documentAccessLogResponseDtoActionEnumSerializer;

  const DocumentAccessLogResponseDtoActionEnum._(String name) : super(name);

  static BuiltSet<DocumentAccessLogResponseDtoActionEnum> get values =>
      _$documentAccessLogResponseDtoActionEnumValues;
  static DocumentAccessLogResponseDtoActionEnum valueOf(String name) =>
      _$documentAccessLogResponseDtoActionEnumValueOf(name);
}
