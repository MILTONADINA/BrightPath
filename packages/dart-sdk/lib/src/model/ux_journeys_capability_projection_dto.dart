//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/ux_journeys_page_meta_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/ux_journeys_capability_item_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'ux_journeys_capability_projection_dto.g.dart';

/// UxJourneysCapabilityProjectionDto
///
/// Properties:
/// * [releaseState]
/// * [reasonCode] - Why the projection is what it is (release_authority_unavailable while no signed profile exists)
/// * [surface]
/// * [items]
/// * [pagination]
/// * [meta]
@BuiltValue()
abstract class UxJourneysCapabilityProjectionDto
    implements
        Built<UxJourneysCapabilityProjectionDto,
            UxJourneysCapabilityProjectionDtoBuilder> {
  @BuiltValueField(wireName: r'release_state')
  UxJourneysCapabilityProjectionDtoReleaseStateEnum get releaseState;
  // enum releaseStateEnum {  ADMITTED,  AUTHORITY_UNAVAILABLE,  };

  /// Why the projection is what it is (release_authority_unavailable while no signed profile exists)
  @BuiltValueField(wireName: r'reason_code')
  String get reasonCode;

  @BuiltValueField(wireName: r'surface')
  UxJourneysCapabilityProjectionDtoSurfaceEnum get surface;
  // enum surfaceEnum {  portal,  native,  pwa,  };

  @BuiltValueField(wireName: r'items')
  BuiltList<UxJourneysCapabilityItemDto> get items;

  @BuiltValueField(wireName: r'pagination')
  UxJourneysCapabilityProjectionDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'meta')
  UxJourneysPageMetaDto get meta;

  UxJourneysCapabilityProjectionDto._();

  factory UxJourneysCapabilityProjectionDto(
          [void updates(UxJourneysCapabilityProjectionDtoBuilder b)]) =
      _$UxJourneysCapabilityProjectionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UxJourneysCapabilityProjectionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UxJourneysCapabilityProjectionDto> get serializer =>
      _$UxJourneysCapabilityProjectionDtoSerializer();
}

class _$UxJourneysCapabilityProjectionDtoSerializer
    implements PrimitiveSerializer<UxJourneysCapabilityProjectionDto> {
  @override
  final Iterable<Type> types = const [
    UxJourneysCapabilityProjectionDto,
    _$UxJourneysCapabilityProjectionDto
  ];

  @override
  final String wireName = r'UxJourneysCapabilityProjectionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UxJourneysCapabilityProjectionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'release_state';
    yield serializers.serialize(
      object.releaseState,
      specifiedType:
          const FullType(UxJourneysCapabilityProjectionDtoReleaseStateEnum),
    );
    yield r'reason_code';
    yield serializers.serialize(
      object.reasonCode,
      specifiedType: const FullType(String),
    );
    yield r'surface';
    yield serializers.serialize(
      object.surface,
      specifiedType:
          const FullType(UxJourneysCapabilityProjectionDtoSurfaceEnum),
    );
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType:
          const FullType(BuiltList, [FullType(UxJourneysCapabilityItemDto)]),
    );
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType:
          const FullType(UxJourneysCapabilityProjectionDtoPaginationEnum),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(UxJourneysPageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UxJourneysCapabilityProjectionDto object, {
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
    required UxJourneysCapabilityProjectionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'release_state':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                UxJourneysCapabilityProjectionDtoReleaseStateEnum),
          ) as UxJourneysCapabilityProjectionDtoReleaseStateEnum;
          result.releaseState = valueDes;
          break;
        case r'reason_code':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reasonCode = valueDes;
          break;
        case r'surface':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(UxJourneysCapabilityProjectionDtoSurfaceEnum),
          ) as UxJourneysCapabilityProjectionDtoSurfaceEnum;
          result.surface = valueDes;
          break;
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(UxJourneysCapabilityItemDto)]),
          ) as BuiltList<UxJourneysCapabilityItemDto>;
          result.items.replace(valueDes);
          break;
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(UxJourneysCapabilityProjectionDtoPaginationEnum),
          ) as UxJourneysCapabilityProjectionDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(UxJourneysPageMetaDto),
          ) as UxJourneysPageMetaDto;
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
  UxJourneysCapabilityProjectionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UxJourneysCapabilityProjectionDtoBuilder();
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

class UxJourneysCapabilityProjectionDtoReleaseStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ADMITTED')
  static const UxJourneysCapabilityProjectionDtoReleaseStateEnum ADMITTED =
      _$uxJourneysCapabilityProjectionDtoReleaseStateEnum_ADMITTED;
  @BuiltValueEnumConst(wireName: r'AUTHORITY_UNAVAILABLE')
  static const UxJourneysCapabilityProjectionDtoReleaseStateEnum
      AUTHORITY_UNAVAILABLE =
      _$uxJourneysCapabilityProjectionDtoReleaseStateEnum_AUTHORITY_UNAVAILABLE;

  static Serializer<UxJourneysCapabilityProjectionDtoReleaseStateEnum>
      get serializer =>
          _$uxJourneysCapabilityProjectionDtoReleaseStateEnumSerializer;

  const UxJourneysCapabilityProjectionDtoReleaseStateEnum._(String name)
      : super(name);

  static BuiltSet<UxJourneysCapabilityProjectionDtoReleaseStateEnum>
      get values => _$uxJourneysCapabilityProjectionDtoReleaseStateEnumValues;
  static UxJourneysCapabilityProjectionDtoReleaseStateEnum valueOf(
          String name) =>
      _$uxJourneysCapabilityProjectionDtoReleaseStateEnumValueOf(name);
}

class UxJourneysCapabilityProjectionDtoSurfaceEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'portal')
  static const UxJourneysCapabilityProjectionDtoSurfaceEnum portal =
      _$uxJourneysCapabilityProjectionDtoSurfaceEnum_portal;
  @BuiltValueEnumConst(wireName: r'native')
  static const UxJourneysCapabilityProjectionDtoSurfaceEnum native_ =
      _$uxJourneysCapabilityProjectionDtoSurfaceEnum_native_;
  @BuiltValueEnumConst(wireName: r'pwa')
  static const UxJourneysCapabilityProjectionDtoSurfaceEnum pwa =
      _$uxJourneysCapabilityProjectionDtoSurfaceEnum_pwa;

  static Serializer<UxJourneysCapabilityProjectionDtoSurfaceEnum>
      get serializer =>
          _$uxJourneysCapabilityProjectionDtoSurfaceEnumSerializer;

  const UxJourneysCapabilityProjectionDtoSurfaceEnum._(String name)
      : super(name);

  static BuiltSet<UxJourneysCapabilityProjectionDtoSurfaceEnum> get values =>
      _$uxJourneysCapabilityProjectionDtoSurfaceEnumValues;
  static UxJourneysCapabilityProjectionDtoSurfaceEnum valueOf(String name) =>
      _$uxJourneysCapabilityProjectionDtoSurfaceEnumValueOf(name);
}

class UxJourneysCapabilityProjectionDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const UxJourneysCapabilityProjectionDtoPaginationEnum LIVE_KEYSET =
      _$uxJourneysCapabilityProjectionDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<UxJourneysCapabilityProjectionDtoPaginationEnum>
      get serializer =>
          _$uxJourneysCapabilityProjectionDtoPaginationEnumSerializer;

  const UxJourneysCapabilityProjectionDtoPaginationEnum._(String name)
      : super(name);

  static BuiltSet<UxJourneysCapabilityProjectionDtoPaginationEnum> get values =>
      _$uxJourneysCapabilityProjectionDtoPaginationEnumValues;
  static UxJourneysCapabilityProjectionDtoPaginationEnum valueOf(String name) =>
      _$uxJourneysCapabilityProjectionDtoPaginationEnumValueOf(name);
}
