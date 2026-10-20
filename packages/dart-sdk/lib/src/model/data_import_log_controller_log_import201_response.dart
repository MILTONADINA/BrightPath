//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/import_history_entry_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'data_import_log_controller_log_import201_response.g.dart';

/// DataImportLogControllerLogImport201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class DataImportLogControllerLogImport201Response
    implements
        Built<
          DataImportLogControllerLogImport201Response,
          DataImportLogControllerLogImport201ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  ImportHistoryEntryDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  DataImportLogControllerLogImport201Response._();

  factory DataImportLogControllerLogImport201Response([
    void updates(DataImportLogControllerLogImport201ResponseBuilder b),
  ]) = _$DataImportLogControllerLogImport201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DataImportLogControllerLogImport201ResponseBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DataImportLogControllerLogImport201Response>
  get serializer => _$DataImportLogControllerLogImport201ResponseSerializer();
}

class _$DataImportLogControllerLogImport201ResponseSerializer
    implements
        PrimitiveSerializer<DataImportLogControllerLogImport201Response> {
  @override
  final Iterable<Type> types = const [
    DataImportLogControllerLogImport201Response,
    _$DataImportLogControllerLogImport201Response,
  ];

  @override
  final String wireName = r'DataImportLogControllerLogImport201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DataImportLogControllerLogImport201Response object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'success';
    yield serializers.serialize(
      object.success,
      specifiedType: const FullType(bool),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(ImportHistoryEntryDto),
    );
    if (object.message != null) {
      yield r'message';
      yield serializers.serialize(
        object.message,
        specifiedType: const FullType(String),
      );
    }
    if (object.meta != null) {
      yield r'meta';
      yield serializers.serialize(
        object.meta,
        specifiedType: const FullType(BrightPathResponseMeta),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    DataImportLogControllerLogImport201Response object, {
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
    required DataImportLogControllerLogImport201ResponseBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'success':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.success = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(ImportHistoryEntryDto),
          ) as ImportHistoryEntryDto;
          result.data.replace(valueDes);
          break;
        case r'message':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.message = valueDes;
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BrightPathResponseMeta),
          ) as BrightPathResponseMeta;
          result.meta.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DataImportLogControllerLogImport201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DataImportLogControllerLogImport201ResponseBuilder();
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
