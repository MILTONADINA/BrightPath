//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/page_meta_dto.dart';
import 'package:brightpath_api/src/model/configured_session_view_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'configured_session_page_dto.g.dart';

/// ConfiguredSessionPageDto
///
/// Properties:
/// * [pagingMode]
/// * [data]
/// * [meta]
@BuiltValue()
abstract class ConfiguredSessionPageDto
    implements
        Built<ConfiguredSessionPageDto, ConfiguredSessionPageDtoBuilder> {
  @BuiltValueField(wireName: r'paging_mode')
  ConfiguredSessionPageDtoPagingModeEnum get pagingMode;
  // enum pagingModeEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'data')
  BuiltList<ConfiguredSessionViewDto> get data;

  @BuiltValueField(wireName: r'meta')
  PageMetaDto get meta;

  ConfiguredSessionPageDto._();

  factory ConfiguredSessionPageDto(
          [void updates(ConfiguredSessionPageDtoBuilder b)]) =
      _$ConfiguredSessionPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ConfiguredSessionPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ConfiguredSessionPageDto> get serializer =>
      _$ConfiguredSessionPageDtoSerializer();
}

class _$ConfiguredSessionPageDtoSerializer
    implements PrimitiveSerializer<ConfiguredSessionPageDto> {
  @override
  final Iterable<Type> types = const [
    ConfiguredSessionPageDto,
    _$ConfiguredSessionPageDto
  ];

  @override
  final String wireName = r'ConfiguredSessionPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ConfiguredSessionPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'paging_mode';
    yield serializers.serialize(
      object.pagingMode,
      specifiedType: const FullType(ConfiguredSessionPageDtoPagingModeEnum),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType:
          const FullType(BuiltList, [FullType(ConfiguredSessionViewDto)]),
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
    ConfiguredSessionPageDto object, {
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
    required ConfiguredSessionPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'paging_mode':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(ConfiguredSessionPageDtoPagingModeEnum),
          ) as ConfiguredSessionPageDtoPagingModeEnum;
          result.pagingMode = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(ConfiguredSessionViewDto)]),
          ) as BuiltList<ConfiguredSessionViewDto>;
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
  ConfiguredSessionPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ConfiguredSessionPageDtoBuilder();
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

class ConfiguredSessionPageDtoPagingModeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const ConfiguredSessionPageDtoPagingModeEnum LIVE_KEYSET =
      _$configuredSessionPageDtoPagingModeEnum_LIVE_KEYSET;

  static Serializer<ConfiguredSessionPageDtoPagingModeEnum> get serializer =>
      _$configuredSessionPageDtoPagingModeEnumSerializer;

  const ConfiguredSessionPageDtoPagingModeEnum._(String name) : super(name);

  static BuiltSet<ConfiguredSessionPageDtoPagingModeEnum> get values =>
      _$configuredSessionPageDtoPagingModeEnumValues;
  static ConfiguredSessionPageDtoPagingModeEnum valueOf(String name) =>
      _$configuredSessionPageDtoPagingModeEnumValueOf(name);
}
