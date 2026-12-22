//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/configured_roster_entry_dto.dart';
import 'package:brightpath_api/src/model/page_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'configured_roster_page_dto.g.dart';

/// ConfiguredRosterPageDto
///
/// Properties:
/// * [pagination]
/// * [pagingMode]
/// * [data]
/// * [meta]
@BuiltValue()
abstract class ConfiguredRosterPageDto
    implements Built<ConfiguredRosterPageDto, ConfiguredRosterPageDtoBuilder> {
  @BuiltValueField(wireName: r'pagination')
  ConfiguredRosterPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'paging_mode')
  ConfiguredRosterPageDtoPagingModeEnum get pagingMode;
  // enum pagingModeEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'data')
  BuiltList<ConfiguredRosterEntryDto> get data;

  @BuiltValueField(wireName: r'meta')
  PageMetaDto get meta;

  ConfiguredRosterPageDto._();

  factory ConfiguredRosterPageDto(
          [void updates(ConfiguredRosterPageDtoBuilder b)]) =
      _$ConfiguredRosterPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ConfiguredRosterPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ConfiguredRosterPageDto> get serializer =>
      _$ConfiguredRosterPageDtoSerializer();
}

class _$ConfiguredRosterPageDtoSerializer
    implements PrimitiveSerializer<ConfiguredRosterPageDto> {
  @override
  final Iterable<Type> types = const [
    ConfiguredRosterPageDto,
    _$ConfiguredRosterPageDto
  ];

  @override
  final String wireName = r'ConfiguredRosterPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ConfiguredRosterPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(ConfiguredRosterPageDtoPaginationEnum),
    );
    yield r'paging_mode';
    yield serializers.serialize(
      object.pagingMode,
      specifiedType: const FullType(ConfiguredRosterPageDtoPagingModeEnum),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType:
          const FullType(BuiltList, [FullType(ConfiguredRosterEntryDto)]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(PageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ConfiguredRosterPageDto object, {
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
    required ConfiguredRosterPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(ConfiguredRosterPageDtoPaginationEnum),
          ) as ConfiguredRosterPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'paging_mode':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(ConfiguredRosterPageDtoPagingModeEnum),
          ) as ConfiguredRosterPageDtoPagingModeEnum;
          result.pagingMode = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(ConfiguredRosterEntryDto)]),
          ) as BuiltList<ConfiguredRosterEntryDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(PageMetaDto),
          ) as PageMetaDto;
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
  ConfiguredRosterPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ConfiguredRosterPageDtoBuilder();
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

class ConfiguredRosterPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const ConfiguredRosterPageDtoPaginationEnum LIVE_KEYSET =
      _$configuredRosterPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<ConfiguredRosterPageDtoPaginationEnum> get serializer =>
      _$configuredRosterPageDtoPaginationEnumSerializer;

  const ConfiguredRosterPageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<ConfiguredRosterPageDtoPaginationEnum> get values =>
      _$configuredRosterPageDtoPaginationEnumValues;
  static ConfiguredRosterPageDtoPaginationEnum valueOf(String name) =>
      _$configuredRosterPageDtoPaginationEnumValueOf(name);
}

class ConfiguredRosterPageDtoPagingModeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const ConfiguredRosterPageDtoPagingModeEnum LIVE_KEYSET =
      _$configuredRosterPageDtoPagingModeEnum_LIVE_KEYSET;

  static Serializer<ConfiguredRosterPageDtoPagingModeEnum> get serializer =>
      _$configuredRosterPageDtoPagingModeEnumSerializer;

  const ConfiguredRosterPageDtoPagingModeEnum._(String name) : super(name);

  static BuiltSet<ConfiguredRosterPageDtoPagingModeEnum> get values =>
      _$configuredRosterPageDtoPagingModeEnumValues;
  static ConfiguredRosterPageDtoPagingModeEnum valueOf(String name) =>
      _$configuredRosterPageDtoPagingModeEnumValueOf(name);
}
