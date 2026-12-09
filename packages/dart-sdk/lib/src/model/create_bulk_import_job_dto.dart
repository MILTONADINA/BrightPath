//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_bulk_import_job_dto.g.dart';

/// CreateBulkImportJobDto
///
/// Properties:
/// * [entityType]
/// * [rows] - Mapped spreadsheet rows; source line is array index + 2
/// * [organizationId]
/// * [mapping] - Mapped target field to source-column relationship
/// * [idempotencyKey] - Stable upload intent key; reused requests replay one job
/// * [fileName]
@BuiltValue()
abstract class CreateBulkImportJobDto
    implements Built<CreateBulkImportJobDto, CreateBulkImportJobDtoBuilder> {
  @BuiltValueField(wireName: r'entityType')
  CreateBulkImportJobDtoEntityTypeEnum get entityType;
  // enum entityTypeEnum {  students,  staff,  };

  /// Mapped spreadsheet rows; source line is array index + 2
  @BuiltValueField(wireName: r'rows')
  BuiltList<BuiltMap<String, JsonObject?>> get rows;

  @BuiltValueField(wireName: r'organizationId')
  String get organizationId;

  /// Mapped target field to source-column relationship
  @BuiltValueField(wireName: r'mapping')
  BuiltMap<String, String>? get mapping;

  /// Stable upload intent key; reused requests replay one job
  @BuiltValueField(wireName: r'idempotencyKey')
  String get idempotencyKey;

  @BuiltValueField(wireName: r'fileName')
  String? get fileName;

  CreateBulkImportJobDto._();

  factory CreateBulkImportJobDto([
    void updates(CreateBulkImportJobDtoBuilder b),
  ]) = _$CreateBulkImportJobDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateBulkImportJobDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateBulkImportJobDto> get serializer =>
      _$CreateBulkImportJobDtoSerializer();
}

class _$CreateBulkImportJobDtoSerializer
    implements PrimitiveSerializer<CreateBulkImportJobDto> {
  @override
  final Iterable<Type> types = const [
    CreateBulkImportJobDto,
    _$CreateBulkImportJobDto,
  ];

  @override
  final String wireName = r'CreateBulkImportJobDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateBulkImportJobDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'entityType';
    yield serializers.serialize(
      object.entityType,
      specifiedType: const FullType(CreateBulkImportJobDtoEntityTypeEnum),
    );
    yield r'rows';
    yield serializers.serialize(
      object.rows,
      specifiedType: const FullType(BuiltList, [
        FullType(BuiltMap, [FullType(String), FullType.nullable(JsonObject)]),
      ]),
    );
    yield r'organizationId';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    if (object.mapping != null) {
      yield r'mapping';
      yield serializers.serialize(
        object.mapping,
        specifiedType: const FullType(BuiltMap, [
          FullType(String),
          FullType(String),
        ]),
      );
    }
    yield r'idempotencyKey';
    yield serializers.serialize(
      object.idempotencyKey,
      specifiedType: const FullType(String),
    );
    if (object.fileName != null) {
      yield r'fileName';
      yield serializers.serialize(
        object.fileName,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateBulkImportJobDto object, {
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
    required CreateBulkImportJobDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'entityType':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CreateBulkImportJobDtoEntityTypeEnum,
                    ),
                  )
                  as CreateBulkImportJobDtoEntityTypeEnum;
          result.entityType = valueDes;
          break;
        case r'rows':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(BuiltMap, [
                        FullType(String),
                        FullType.nullable(JsonObject),
                      ]),
                    ]),
                  )
                  as BuiltList<BuiltMap<String, JsonObject?>>;
          result.rows.replace(valueDes);
          break;
        case r'organizationId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'mapping':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType(String),
                    ]),
                  )
                  as BuiltMap<String, String>;
          result.mapping.replace(valueDes);
          break;
        case r'idempotencyKey':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.idempotencyKey = valueDes;
          break;
        case r'fileName':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.fileName = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateBulkImportJobDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateBulkImportJobDtoBuilder();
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

class CreateBulkImportJobDtoEntityTypeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'students')
  static const CreateBulkImportJobDtoEntityTypeEnum students =
      _$createBulkImportJobDtoEntityTypeEnum_students;
  @BuiltValueEnumConst(wireName: r'staff')
  static const CreateBulkImportJobDtoEntityTypeEnum staff =
      _$createBulkImportJobDtoEntityTypeEnum_staff;

  static Serializer<CreateBulkImportJobDtoEntityTypeEnum> get serializer =>
      _$createBulkImportJobDtoEntityTypeEnumSerializer;

  const CreateBulkImportJobDtoEntityTypeEnum._(String name) : super(name);

  static BuiltSet<CreateBulkImportJobDtoEntityTypeEnum> get values =>
      _$createBulkImportJobDtoEntityTypeEnumValues;
  static CreateBulkImportJobDtoEntityTypeEnum valueOf(String name) =>
      _$createBulkImportJobDtoEntityTypeEnumValueOf(name);
}
