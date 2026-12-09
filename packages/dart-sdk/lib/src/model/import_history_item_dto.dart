//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'import_history_item_dto.g.dart';

/// ImportHistoryItemDto
///
/// Properties:
/// * [id]
/// * [action]
/// * [importType]
/// * [fileName]
/// * [recordsTotal]
/// * [recordsSuccess]
/// * [recordsFailed]
/// * [status]
/// * [startedAt]
@BuiltValue()
abstract class ImportHistoryItemDto
    implements Built<ImportHistoryItemDto, ImportHistoryItemDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'action')
  String get action;

  @BuiltValueField(wireName: r'import_type')
  ImportHistoryItemDtoImportTypeEnum? get importType;
  // enum importTypeEnum {  students,  staff,  grades,  };

  @BuiltValueField(wireName: r'file_name')
  String? get fileName;

  @BuiltValueField(wireName: r'records_total')
  int? get recordsTotal;

  @BuiltValueField(wireName: r'records_success')
  int? get recordsSuccess;

  @BuiltValueField(wireName: r'records_failed')
  int? get recordsFailed;

  @BuiltValueField(wireName: r'status')
  String get status;

  @BuiltValueField(wireName: r'started_at')
  DateTime get startedAt;

  ImportHistoryItemDto._();

  factory ImportHistoryItemDto([void updates(ImportHistoryItemDtoBuilder b)]) =
      _$ImportHistoryItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ImportHistoryItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ImportHistoryItemDto> get serializer =>
      _$ImportHistoryItemDtoSerializer();
}

class _$ImportHistoryItemDtoSerializer
    implements PrimitiveSerializer<ImportHistoryItemDto> {
  @override
  final Iterable<Type> types = const [
    ImportHistoryItemDto,
    _$ImportHistoryItemDto,
  ];

  @override
  final String wireName = r'ImportHistoryItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ImportHistoryItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'action';
    yield serializers.serialize(
      object.action,
      specifiedType: const FullType(String),
    );
    if (object.importType != null) {
      yield r'import_type';
      yield serializers.serialize(
        object.importType,
        specifiedType: const FullType.nullable(
          ImportHistoryItemDtoImportTypeEnum,
        ),
      );
    }
    if (object.fileName != null) {
      yield r'file_name';
      yield serializers.serialize(
        object.fileName,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.recordsTotal != null) {
      yield r'records_total';
      yield serializers.serialize(
        object.recordsTotal,
        specifiedType: const FullType.nullable(int),
      );
    }
    if (object.recordsSuccess != null) {
      yield r'records_success';
      yield serializers.serialize(
        object.recordsSuccess,
        specifiedType: const FullType.nullable(int),
      );
    }
    if (object.recordsFailed != null) {
      yield r'records_failed';
      yield serializers.serialize(
        object.recordsFailed,
        specifiedType: const FullType.nullable(int),
      );
    }
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(String),
    );
    yield r'started_at';
    yield serializers.serialize(
      object.startedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ImportHistoryItemDto object, {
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
    required ImportHistoryItemDtoBuilder result,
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
        case r'action':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.action = valueDes;
          break;
        case r'import_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      ImportHistoryItemDtoImportTypeEnum,
                    ),
                  )
                  as ImportHistoryItemDtoImportTypeEnum?;
          if (valueDes == null) continue;
          result.importType = valueDes;
          break;
        case r'file_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.fileName = valueDes;
          break;
        case r'records_total':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(int),
                  )
                  as int?;
          if (valueDes == null) continue;
          result.recordsTotal = valueDes;
          break;
        case r'records_success':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(int),
                  )
                  as int?;
          if (valueDes == null) continue;
          result.recordsSuccess = valueDes;
          break;
        case r'records_failed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(int),
                  )
                  as int?;
          if (valueDes == null) continue;
          result.recordsFailed = valueDes;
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
        case r'started_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.startedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ImportHistoryItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ImportHistoryItemDtoBuilder();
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

class ImportHistoryItemDtoImportTypeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'students')
  static const ImportHistoryItemDtoImportTypeEnum students =
      _$importHistoryItemDtoImportTypeEnum_students;
  @BuiltValueEnumConst(wireName: r'staff')
  static const ImportHistoryItemDtoImportTypeEnum staff =
      _$importHistoryItemDtoImportTypeEnum_staff;
  @BuiltValueEnumConst(wireName: r'grades')
  static const ImportHistoryItemDtoImportTypeEnum grades =
      _$importHistoryItemDtoImportTypeEnum_grades;

  static Serializer<ImportHistoryItemDtoImportTypeEnum> get serializer =>
      _$importHistoryItemDtoImportTypeEnumSerializer;

  const ImportHistoryItemDtoImportTypeEnum._(String name) : super(name);

  static BuiltSet<ImportHistoryItemDtoImportTypeEnum> get values =>
      _$importHistoryItemDtoImportTypeEnumValues;
  static ImportHistoryItemDtoImportTypeEnum valueOf(String name) =>
      _$importHistoryItemDtoImportTypeEnumValueOf(name);
}
