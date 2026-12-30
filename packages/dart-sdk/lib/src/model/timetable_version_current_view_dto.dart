//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/timetable_version_current_slot_dto.dart';
import 'package:brightpath_api/src/model/timetable_version_current_version_dto.dart';
import 'package:brightpath_api/src/model/timetable_version_freshness_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/timetable_version_current_meta_dto.dart';
import 'package:brightpath_api/src/model/timetable_version_resync_dto.dart';
import 'package:brightpath_api/src/model/timetable_version_view_labels_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'timetable_version_current_view_dto.g.dart';

/// TimetableVersionCurrentViewDto
///
/// Properties:
/// * [pagination] - Paging mode (API_DESIGN_SPEC §1): each page reflects current authorized state; no snapshot completeness claim
/// * [version]
/// * [freshness]
/// * [resync]
/// * [labels]
/// * [slots]
/// * [meta]
@BuiltValue()
abstract class TimetableVersionCurrentViewDto
    implements
        Built<TimetableVersionCurrentViewDto,
            TimetableVersionCurrentViewDtoBuilder> {
  /// Paging mode (API_DESIGN_SPEC §1): each page reflects current authorized state; no snapshot completeness claim
  @BuiltValueField(wireName: r'pagination')
  TimetableVersionCurrentViewDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'version')
  TimetableVersionCurrentVersionDto get version;

  @BuiltValueField(wireName: r'freshness')
  TimetableVersionFreshnessDto get freshness;

  @BuiltValueField(wireName: r'resync')
  TimetableVersionResyncDto get resync;

  @BuiltValueField(wireName: r'labels')
  TimetableVersionViewLabelsDto get labels;

  @BuiltValueField(wireName: r'slots')
  BuiltList<TimetableVersionCurrentSlotDto> get slots;

  @BuiltValueField(wireName: r'meta')
  TimetableVersionCurrentMetaDto get meta;

  TimetableVersionCurrentViewDto._();

  factory TimetableVersionCurrentViewDto(
          [void updates(TimetableVersionCurrentViewDtoBuilder b)]) =
      _$TimetableVersionCurrentViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TimetableVersionCurrentViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TimetableVersionCurrentViewDto> get serializer =>
      _$TimetableVersionCurrentViewDtoSerializer();
}

class _$TimetableVersionCurrentViewDtoSerializer
    implements PrimitiveSerializer<TimetableVersionCurrentViewDto> {
  @override
  final Iterable<Type> types = const [
    TimetableVersionCurrentViewDto,
    _$TimetableVersionCurrentViewDto
  ];

  @override
  final String wireName = r'TimetableVersionCurrentViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TimetableVersionCurrentViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType:
          const FullType(TimetableVersionCurrentViewDtoPaginationEnum),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(TimetableVersionCurrentVersionDto),
    );
    yield r'freshness';
    yield serializers.serialize(
      object.freshness,
      specifiedType: const FullType(TimetableVersionFreshnessDto),
    );
    yield r'resync';
    yield serializers.serialize(
      object.resync,
      specifiedType: const FullType(TimetableVersionResyncDto),
    );
    yield r'labels';
    yield serializers.serialize(
      object.labels,
      specifiedType: const FullType(TimetableVersionViewLabelsDto),
    );
    yield r'slots';
    yield serializers.serialize(
      object.slots,
      specifiedType:
          const FullType(BuiltList, [FullType(TimetableVersionCurrentSlotDto)]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(TimetableVersionCurrentMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TimetableVersionCurrentViewDto object, {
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
    required TimetableVersionCurrentViewDtoBuilder result,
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
                const FullType(TimetableVersionCurrentViewDtoPaginationEnum),
          ) as TimetableVersionCurrentViewDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(TimetableVersionCurrentVersionDto),
          ) as TimetableVersionCurrentVersionDto;
          result.version.replace(valueDes);
          break;
        case r'freshness':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(TimetableVersionFreshnessDto),
          ) as TimetableVersionFreshnessDto;
          result.freshness.replace(valueDes);
          break;
        case r'resync':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(TimetableVersionResyncDto),
          ) as TimetableVersionResyncDto;
          result.resync.replace(valueDes);
          break;
        case r'labels':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(TimetableVersionViewLabelsDto),
          ) as TimetableVersionViewLabelsDto;
          result.labels.replace(valueDes);
          break;
        case r'slots':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(TimetableVersionCurrentSlotDto)]),
          ) as BuiltList<TimetableVersionCurrentSlotDto>;
          result.slots.replace(valueDes);
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(TimetableVersionCurrentMetaDto),
          ) as TimetableVersionCurrentMetaDto;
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
  TimetableVersionCurrentViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TimetableVersionCurrentViewDtoBuilder();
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

class TimetableVersionCurrentViewDtoPaginationEnum extends EnumClass {
  /// Paging mode (API_DESIGN_SPEC §1): each page reflects current authorized state; no snapshot completeness claim
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const TimetableVersionCurrentViewDtoPaginationEnum LIVE_KEYSET =
      _$timetableVersionCurrentViewDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<TimetableVersionCurrentViewDtoPaginationEnum>
      get serializer =>
          _$timetableVersionCurrentViewDtoPaginationEnumSerializer;

  const TimetableVersionCurrentViewDtoPaginationEnum._(String name)
      : super(name);

  static BuiltSet<TimetableVersionCurrentViewDtoPaginationEnum> get values =>
      _$timetableVersionCurrentViewDtoPaginationEnumValues;
  static TimetableVersionCurrentViewDtoPaginationEnum valueOf(String name) =>
      _$timetableVersionCurrentViewDtoPaginationEnumValueOf(name);
}
