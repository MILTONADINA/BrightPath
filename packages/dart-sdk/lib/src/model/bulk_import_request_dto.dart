//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'bulk_import_request_dto.g.dart';

/// BulkImportRequestDto
///
/// Properties:
/// * [entityType]
/// * [rows] - Mapped spreadsheet rows; source line is array index + 2
/// * [organizationId]
/// * [mapping] - Mapped target field to source-column relationship
@BuiltValue()
abstract class BulkImportRequestDto
    implements Built<BulkImportRequestDto, BulkImportRequestDtoBuilder> {
  @BuiltValueField(wireName: r'entityType')
  BulkImportRequestDtoEntityTypeEnum get entityType;
  // enum entityTypeEnum {  students,  staff,  };

  /// Mapped spreadsheet rows; source line is array index + 2
  @BuiltValueField(wireName: r'rows')
  BuiltList<BuiltMap<String, JsonObject?>> get rows;

  @BuiltValueField(wireName: r'organizationId')
  String get organizationId;

  /// Mapped target field to source-column relationship
  @BuiltValueField(wireName: r'mapping')
  BuiltMap<String, String>? get mapping;

  BulkImportRequestDto._();

  factory BulkImportRequestDto([void updates(BulkImportRequestDtoBuilder b)]) =
      _$BulkImportRequestDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BulkImportRequestDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BulkImportRequestDto> get serializer =>
      _$BulkImportRequestDtoSerializer();
}

class _$BulkImportRequestDtoSerializer
    implements PrimitiveSerializer<BulkImportRequestDto> {
  @override
  final Iterable<Type> types = const [
    BulkImportRequestDto,
    _$BulkImportRequestDto,
  ];

  @override
  final String wireName = r'BulkImportRequestDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BulkImportRequestDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'entityType';
    yield serializers.serialize(
      object.entityType,
      specifiedType: const FullType(BulkImportRequestDtoEntityTypeEnum),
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
  }

  @override
  Object serialize(
    Serializers serializers,
    BulkImportRequestDto object, {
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
    required BulkImportRequestDtoBuilder result,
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
                      BulkImportRequestDtoEntityTypeEnum,
                    ),
                  )
                  as BulkImportRequestDtoEntityTypeEnum;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  BulkImportRequestDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BulkImportRequestDtoBuilder();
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

class BulkImportRequestDtoEntityTypeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'students')
  static const BulkImportRequestDtoEntityTypeEnum students =
      _$bulkImportRequestDtoEntityTypeEnum_students;
  @BuiltValueEnumConst(wireName: r'staff')
  static const BulkImportRequestDtoEntityTypeEnum staff =
      _$bulkImportRequestDtoEntityTypeEnum_staff;

  static Serializer<BulkImportRequestDtoEntityTypeEnum> get serializer =>
      _$bulkImportRequestDtoEntityTypeEnumSerializer;

  const BulkImportRequestDtoEntityTypeEnum._(String name) : super(name);

  static BuiltSet<BulkImportRequestDtoEntityTypeEnum> get values =>
      _$bulkImportRequestDtoEntityTypeEnumValues;
  static BulkImportRequestDtoEntityTypeEnum valueOf(String name) =>
      _$bulkImportRequestDtoEntityTypeEnumValueOf(name);
}
