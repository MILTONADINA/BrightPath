//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/offline_boundaries_journey_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'offline_boundaries_manifest_dto.g.dart';

/// OfflineBoundariesManifestDto
///
/// Properties:
/// * [profileId]
/// * [surface]
/// * [pwaMode]
/// * [retainsNothing] - True when the surface may retain nothing offline.
/// * [journeys]
@BuiltValue()
abstract class OfflineBoundariesManifestDto
    implements
        Built<
          OfflineBoundariesManifestDto,
          OfflineBoundariesManifestDtoBuilder
        > {
  @BuiltValueField(wireName: r'profile_id')
  String get profileId;

  @BuiltValueField(wireName: r'surface')
  OfflineBoundariesManifestDtoSurfaceEnum get surface;
  // enum surfaceEnum {  marketing,  portal,  pwa,  native,  };

  @BuiltValueField(wireName: r'pwa_mode')
  OfflineBoundariesManifestDtoPwaModeEnum get pwaMode;
  // enum pwaModeEnum {  off,  on,  };

  /// True when the surface may retain nothing offline.
  @BuiltValueField(wireName: r'retains_nothing')
  bool get retainsNothing;

  @BuiltValueField(wireName: r'journeys')
  BuiltList<OfflineBoundariesJourneyDto> get journeys;

  OfflineBoundariesManifestDto._();

  factory OfflineBoundariesManifestDto([
    void updates(OfflineBoundariesManifestDtoBuilder b),
  ]) = _$OfflineBoundariesManifestDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(OfflineBoundariesManifestDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<OfflineBoundariesManifestDto> get serializer =>
      _$OfflineBoundariesManifestDtoSerializer();
}

class _$OfflineBoundariesManifestDtoSerializer
    implements PrimitiveSerializer<OfflineBoundariesManifestDto> {
  @override
  final Iterable<Type> types = const [
    OfflineBoundariesManifestDto,
    _$OfflineBoundariesManifestDto,
  ];

  @override
  final String wireName = r'OfflineBoundariesManifestDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    OfflineBoundariesManifestDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'profile_id';
    yield serializers.serialize(
      object.profileId,
      specifiedType: const FullType(String),
    );
    yield r'surface';
    yield serializers.serialize(
      object.surface,
      specifiedType: const FullType(OfflineBoundariesManifestDtoSurfaceEnum),
    );
    yield r'pwa_mode';
    yield serializers.serialize(
      object.pwaMode,
      specifiedType: const FullType(OfflineBoundariesManifestDtoPwaModeEnum),
    );
    yield r'retains_nothing';
    yield serializers.serialize(
      object.retainsNothing,
      specifiedType: const FullType(bool),
    );
    yield r'journeys';
    yield serializers.serialize(
      object.journeys,
      specifiedType: const FullType(BuiltList, [
        FullType(OfflineBoundariesJourneyDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    OfflineBoundariesManifestDto object, {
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
    required OfflineBoundariesManifestDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'profile_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.profileId = valueDes;
          break;
        case r'surface':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      OfflineBoundariesManifestDtoSurfaceEnum,
                    ),
                  )
                  as OfflineBoundariesManifestDtoSurfaceEnum;
          result.surface = valueDes;
          break;
        case r'pwa_mode':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      OfflineBoundariesManifestDtoPwaModeEnum,
                    ),
                  )
                  as OfflineBoundariesManifestDtoPwaModeEnum;
          result.pwaMode = valueDes;
          break;
        case r'retains_nothing':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.retainsNothing = valueDes;
          break;
        case r'journeys':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(OfflineBoundariesJourneyDto),
                    ]),
                  )
                  as BuiltList<OfflineBoundariesJourneyDto>;
          result.journeys.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  OfflineBoundariesManifestDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = OfflineBoundariesManifestDtoBuilder();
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

class OfflineBoundariesManifestDtoSurfaceEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'marketing')
  static const OfflineBoundariesManifestDtoSurfaceEnum marketing =
      _$offlineBoundariesManifestDtoSurfaceEnum_marketing;
  @BuiltValueEnumConst(wireName: r'portal')
  static const OfflineBoundariesManifestDtoSurfaceEnum portal =
      _$offlineBoundariesManifestDtoSurfaceEnum_portal;
  @BuiltValueEnumConst(wireName: r'pwa')
  static const OfflineBoundariesManifestDtoSurfaceEnum pwa =
      _$offlineBoundariesManifestDtoSurfaceEnum_pwa;
  @BuiltValueEnumConst(wireName: r'native')
  static const OfflineBoundariesManifestDtoSurfaceEnum native_ =
      _$offlineBoundariesManifestDtoSurfaceEnum_native_;

  static Serializer<OfflineBoundariesManifestDtoSurfaceEnum> get serializer =>
      _$offlineBoundariesManifestDtoSurfaceEnumSerializer;

  const OfflineBoundariesManifestDtoSurfaceEnum._(String name) : super(name);

  static BuiltSet<OfflineBoundariesManifestDtoSurfaceEnum> get values =>
      _$offlineBoundariesManifestDtoSurfaceEnumValues;
  static OfflineBoundariesManifestDtoSurfaceEnum valueOf(String name) =>
      _$offlineBoundariesManifestDtoSurfaceEnumValueOf(name);
}

class OfflineBoundariesManifestDtoPwaModeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'off')
  static const OfflineBoundariesManifestDtoPwaModeEnum off =
      _$offlineBoundariesManifestDtoPwaModeEnum_off;
  @BuiltValueEnumConst(wireName: r'on')
  static const OfflineBoundariesManifestDtoPwaModeEnum on_ =
      _$offlineBoundariesManifestDtoPwaModeEnum_on_;

  static Serializer<OfflineBoundariesManifestDtoPwaModeEnum> get serializer =>
      _$offlineBoundariesManifestDtoPwaModeEnumSerializer;

  const OfflineBoundariesManifestDtoPwaModeEnum._(String name) : super(name);

  static BuiltSet<OfflineBoundariesManifestDtoPwaModeEnum> get values =>
      _$offlineBoundariesManifestDtoPwaModeEnumValues;
  static OfflineBoundariesManifestDtoPwaModeEnum valueOf(String name) =>
      _$offlineBoundariesManifestDtoPwaModeEnumValueOf(name);
}
