//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'file_issuance_reserve_dto.g.dart';

/// FileIssuanceReserveDto
///
/// Properties:
/// * [organizationId] - Operational school leaf
/// * [category]
/// * [fileName]
/// * [mimeType]
/// * [sizeBytes] - Exact expected byte count
/// * [intentId] - Stable client intent (FR-016 durable contract kept from the removed feature 15 reserve route)
@BuiltValue()
abstract class FileIssuanceReserveDto
    implements Built<FileIssuanceReserveDto, FileIssuanceReserveDtoBuilder> {
  /// Operational school leaf
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'category')
  FileIssuanceReserveDtoCategoryEnum get category;
  // enum categoryEnum {  avatar,  document,  assignment,  chat_attachment,  };

  @BuiltValueField(wireName: r'file_name')
  String get fileName;

  @BuiltValueField(wireName: r'mime_type')
  String get mimeType;

  /// Exact expected byte count
  @BuiltValueField(wireName: r'size_bytes')
  num get sizeBytes;

  /// Stable client intent (FR-016 durable contract kept from the removed feature 15 reserve route)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  FileIssuanceReserveDto._();

  factory FileIssuanceReserveDto([
    void updates(FileIssuanceReserveDtoBuilder b),
  ]) = _$FileIssuanceReserveDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FileIssuanceReserveDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FileIssuanceReserveDto> get serializer =>
      _$FileIssuanceReserveDtoSerializer();
}

class _$FileIssuanceReserveDtoSerializer
    implements PrimitiveSerializer<FileIssuanceReserveDto> {
  @override
  final Iterable<Type> types = const [
    FileIssuanceReserveDto,
    _$FileIssuanceReserveDto,
  ];

  @override
  final String wireName = r'FileIssuanceReserveDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FileIssuanceReserveDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'category';
    yield serializers.serialize(
      object.category,
      specifiedType: const FullType(FileIssuanceReserveDtoCategoryEnum),
    );
    yield r'file_name';
    yield serializers.serialize(
      object.fileName,
      specifiedType: const FullType(String),
    );
    yield r'mime_type';
    yield serializers.serialize(
      object.mimeType,
      specifiedType: const FullType(String),
    );
    yield r'size_bytes';
    yield serializers.serialize(
      object.sizeBytes,
      specifiedType: const FullType(num),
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
    FileIssuanceReserveDto object, {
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
    required FileIssuanceReserveDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'category':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      FileIssuanceReserveDtoCategoryEnum,
                    ),
                  )
                  as FileIssuanceReserveDtoCategoryEnum;
          result.category = valueDes;
          break;
        case r'file_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.fileName = valueDes;
          break;
        case r'mime_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.mimeType = valueDes;
          break;
        case r'size_bytes':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.sizeBytes = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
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
  FileIssuanceReserveDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FileIssuanceReserveDtoBuilder();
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

class FileIssuanceReserveDtoCategoryEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'avatar')
  static const FileIssuanceReserveDtoCategoryEnum avatar =
      _$fileIssuanceReserveDtoCategoryEnum_avatar;
  @BuiltValueEnumConst(wireName: r'document')
  static const FileIssuanceReserveDtoCategoryEnum document =
      _$fileIssuanceReserveDtoCategoryEnum_document;
  @BuiltValueEnumConst(wireName: r'assignment')
  static const FileIssuanceReserveDtoCategoryEnum assignment =
      _$fileIssuanceReserveDtoCategoryEnum_assignment;
  @BuiltValueEnumConst(wireName: r'chat_attachment')
  static const FileIssuanceReserveDtoCategoryEnum chatAttachment =
      _$fileIssuanceReserveDtoCategoryEnum_chatAttachment;

  static Serializer<FileIssuanceReserveDtoCategoryEnum> get serializer =>
      _$fileIssuanceReserveDtoCategoryEnumSerializer;

  const FileIssuanceReserveDtoCategoryEnum._(String name) : super(name);

  static BuiltSet<FileIssuanceReserveDtoCategoryEnum> get values =>
      _$fileIssuanceReserveDtoCategoryEnumValues;
  static FileIssuanceReserveDtoCategoryEnum valueOf(String name) =>
      _$fileIssuanceReserveDtoCategoryEnumValueOf(name);
}
