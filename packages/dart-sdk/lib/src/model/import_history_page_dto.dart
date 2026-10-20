//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/import_history_meta_dto.dart';
import 'package:brightpath_api/src/model/import_history_entry_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'import_history_page_dto.g.dart';

/// ImportHistoryPageDto
///
/// Properties:
/// * [success]
/// * [data]
/// * [meta]
@BuiltValue()
abstract class ImportHistoryPageDto
    implements Built<ImportHistoryPageDto, ImportHistoryPageDtoBuilder> {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  BuiltList<ImportHistoryEntryDto> get data;

  @BuiltValueField(wireName: r'meta')
  ImportHistoryMetaDto get meta;

  ImportHistoryPageDto._();

  factory ImportHistoryPageDto([void updates(ImportHistoryPageDtoBuilder b)]) =
      _$ImportHistoryPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ImportHistoryPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ImportHistoryPageDto> get serializer =>
      _$ImportHistoryPageDtoSerializer();
}

class _$ImportHistoryPageDtoSerializer
    implements PrimitiveSerializer<ImportHistoryPageDto> {
  @override
  final Iterable<Type> types = const [
    ImportHistoryPageDto,
    _$ImportHistoryPageDto,
  ];

  @override
  final String wireName = r'ImportHistoryPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ImportHistoryPageDto object, {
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
      specifiedType: const FullType(BuiltList, [
        FullType(ImportHistoryEntryDto),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(ImportHistoryMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ImportHistoryPageDto object, {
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
    required ImportHistoryPageDtoBuilder result,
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
            specifiedType: const FullType(BuiltList, [
              FullType(ImportHistoryEntryDto),
            ]),
          ) as BuiltList<ImportHistoryEntryDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(ImportHistoryMetaDto),
          ) as ImportHistoryMetaDto;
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
  ImportHistoryPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ImportHistoryPageDtoBuilder();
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
