//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'offline_boundary_create_dto.g.dart';

/// OfflineBoundaryCreateDto
///
/// Properties:
/// * [profileId]
/// * [surface]
/// * [journeyId]
/// * [catalogueOperationId]
/// * [custodyClass]
/// * [retentionRule]
/// * [purgeRule]
/// * [effectiveFrom]
/// * [effectiveTo]
@BuiltValue()
abstract class OfflineBoundaryCreateDto
    implements
        Built<OfflineBoundaryCreateDto, OfflineBoundaryCreateDtoBuilder> {
  @BuiltValueField(wireName: r'profile_id')
  String get profileId;

  @BuiltValueField(wireName: r'surface')
  OfflineBoundaryCreateDtoSurfaceEnum get surface;
  // enum surfaceEnum {  marketing,  portal,  pwa,  native,  };

  @BuiltValueField(wireName: r'journey_id')
  String get journeyId;

  @BuiltValueField(wireName: r'catalogue_operation_id')
  String get catalogueOperationId;

  @BuiltValueField(wireName: r'custody_class')
  String get custodyClass;

  @BuiltValueField(wireName: r'retention_rule')
  String get retentionRule;

  @BuiltValueField(wireName: r'purge_rule')
  String get purgeRule;

  @BuiltValueField(wireName: r'effective_from')
  DateTime get effectiveFrom;

  @BuiltValueField(wireName: r'effective_to')
  DateTime? get effectiveTo;

  OfflineBoundaryCreateDto._();

  factory OfflineBoundaryCreateDto(
          [void updates(OfflineBoundaryCreateDtoBuilder b)]) =
      _$OfflineBoundaryCreateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(OfflineBoundaryCreateDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<OfflineBoundaryCreateDto> get serializer =>
      _$OfflineBoundaryCreateDtoSerializer();
}

class _$OfflineBoundaryCreateDtoSerializer
    implements PrimitiveSerializer<OfflineBoundaryCreateDto> {
  @override
  final Iterable<Type> types = const [
    OfflineBoundaryCreateDto,
    _$OfflineBoundaryCreateDto
  ];

  @override
  final String wireName = r'OfflineBoundaryCreateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    OfflineBoundaryCreateDto object, {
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
      specifiedType: const FullType(OfflineBoundaryCreateDtoSurfaceEnum),
    );
    yield r'journey_id';
    yield serializers.serialize(
      object.journeyId,
      specifiedType: const FullType(String),
    );
    yield r'catalogue_operation_id';
    yield serializers.serialize(
      object.catalogueOperationId,
      specifiedType: const FullType(String),
    );
    yield r'custody_class';
    yield serializers.serialize(
      object.custodyClass,
      specifiedType: const FullType(String),
    );
    yield r'retention_rule';
    yield serializers.serialize(
      object.retentionRule,
      specifiedType: const FullType(String),
    );
    yield r'purge_rule';
    yield serializers.serialize(
      object.purgeRule,
      specifiedType: const FullType(String),
    );
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(DateTime),
    );
    if (object.effectiveTo != null) {
      yield r'effective_to';
      yield serializers.serialize(
        object.effectiveTo,
        specifiedType: const FullType(DateTime),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    OfflineBoundaryCreateDto object, {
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
    required OfflineBoundaryCreateDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'profile_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.profileId = valueDes;
          break;
        case r'surface':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(OfflineBoundaryCreateDtoSurfaceEnum),
          ) as OfflineBoundaryCreateDtoSurfaceEnum;
          result.surface = valueDes;
          break;
        case r'journey_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.journeyId = valueDes;
          break;
        case r'catalogue_operation_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.catalogueOperationId = valueDes;
          break;
        case r'custody_class':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.custodyClass = valueDes;
          break;
        case r'retention_rule':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.retentionRule = valueDes;
          break;
        case r'purge_rule':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.purgeRule = valueDes;
          break;
        case r'effective_from':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.effectiveFrom = valueDes;
          break;
        case r'effective_to':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.effectiveTo = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  OfflineBoundaryCreateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = OfflineBoundaryCreateDtoBuilder();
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

class OfflineBoundaryCreateDtoSurfaceEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'marketing')
  static const OfflineBoundaryCreateDtoSurfaceEnum marketing =
      _$offlineBoundaryCreateDtoSurfaceEnum_marketing;
  @BuiltValueEnumConst(wireName: r'portal')
  static const OfflineBoundaryCreateDtoSurfaceEnum portal =
      _$offlineBoundaryCreateDtoSurfaceEnum_portal;
  @BuiltValueEnumConst(wireName: r'pwa')
  static const OfflineBoundaryCreateDtoSurfaceEnum pwa =
      _$offlineBoundaryCreateDtoSurfaceEnum_pwa;
  @BuiltValueEnumConst(wireName: r'native')
  static const OfflineBoundaryCreateDtoSurfaceEnum native_ =
      _$offlineBoundaryCreateDtoSurfaceEnum_native_;

  static Serializer<OfflineBoundaryCreateDtoSurfaceEnum> get serializer =>
      _$offlineBoundaryCreateDtoSurfaceEnumSerializer;

  const OfflineBoundaryCreateDtoSurfaceEnum._(String name) : super(name);

  static BuiltSet<OfflineBoundaryCreateDtoSurfaceEnum> get values =>
      _$offlineBoundaryCreateDtoSurfaceEnumValues;
  static OfflineBoundaryCreateDtoSurfaceEnum valueOf(String name) =>
      _$offlineBoundaryCreateDtoSurfaceEnumValueOf(name);
}
