//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/readable_export_dto.dart';
import 'package:brightpath_api/src/model/sync_retained_report_list_item_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'sync_retained_report_page_dto.g.dart';

/// SyncRetainedReportPageDto
///
/// Properties:
/// * [exports]
/// * [pagination]
/// * [items]
/// * [nextCursor]
@BuiltValue()
abstract class SyncRetainedReportPageDto
    implements
        Built<SyncRetainedReportPageDto, SyncRetainedReportPageDtoBuilder> {
  @BuiltValueField(wireName: r'exports')
  BuiltList<ReadableExportDto> get exports;

  @BuiltValueField(wireName: r'pagination')
  SyncRetainedReportPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'items')
  BuiltList<SyncRetainedReportListItemDto> get items;

  @BuiltValueField(wireName: r'nextCursor')
  String? get nextCursor;

  SyncRetainedReportPageDto._();

  factory SyncRetainedReportPageDto(
          [void updates(SyncRetainedReportPageDtoBuilder b)]) =
      _$SyncRetainedReportPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SyncRetainedReportPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SyncRetainedReportPageDto> get serializer =>
      _$SyncRetainedReportPageDtoSerializer();
}

class _$SyncRetainedReportPageDtoSerializer
    implements PrimitiveSerializer<SyncRetainedReportPageDto> {
  @override
  final Iterable<Type> types = const [
    SyncRetainedReportPageDto,
    _$SyncRetainedReportPageDto
  ];

  @override
  final String wireName = r'SyncRetainedReportPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SyncRetainedReportPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'exports';
    yield serializers.serialize(
      object.exports,
      specifiedType: const FullType(BuiltList, [FullType(ReadableExportDto)]),
    );
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(SyncRetainedReportPageDtoPaginationEnum),
    );
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType:
          const FullType(BuiltList, [FullType(SyncRetainedReportListItemDto)]),
    );
    yield r'nextCursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    SyncRetainedReportPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required SyncRetainedReportPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'exports':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(ReadableExportDto)]),
          ) as BuiltList<ReadableExportDto>;
          result.exports.replace(valueDes);
          break;
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(SyncRetainedReportPageDtoPaginationEnum),
          ) as SyncRetainedReportPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(SyncRetainedReportListItemDto)]),
          ) as BuiltList<SyncRetainedReportListItemDto>;
          result.items.replace(valueDes);
          break;
        case r'nextCursor':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SyncRetainedReportPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SyncRetainedReportPageDtoBuilder();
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

class SyncRetainedReportPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const SyncRetainedReportPageDtoPaginationEnum LIVE_KEYSET =
      _$syncRetainedReportPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<SyncRetainedReportPageDtoPaginationEnum> get serializer =>
      _$syncRetainedReportPageDtoPaginationEnumSerializer;

  const SyncRetainedReportPageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<SyncRetainedReportPageDtoPaginationEnum> get values =>
      _$syncRetainedReportPageDtoPaginationEnumValues;
  static SyncRetainedReportPageDtoPaginationEnum valueOf(String name) =>
      _$syncRetainedReportPageDtoPaginationEnumValueOf(name);
}
