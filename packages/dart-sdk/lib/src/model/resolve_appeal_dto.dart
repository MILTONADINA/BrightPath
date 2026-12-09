//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'resolve_appeal_dto.g.dart';

/// ResolveAppealDto
///
/// Properties:
/// * [intentId] - Client-generated stable intent identifier for replay
/// * [organizationId] - School leaf organization id
/// * [resolution] - Closed resolution of the appeal
/// * [reason] - Versioned reason for the resolution
@BuiltValue()
abstract class ResolveAppealDto
    implements Built<ResolveAppealDto, ResolveAppealDtoBuilder> {
  /// Client-generated stable intent identifier for replay
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// School leaf organization id
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Closed resolution of the appeal
  @BuiltValueField(wireName: r'resolution')
  ResolveAppealDtoResolutionEnum get resolution;
  // enum resolutionEnum {  CONFIRMED,  REFERRED,  };

  /// Versioned reason for the resolution
  @BuiltValueField(wireName: r'reason')
  String get reason;

  ResolveAppealDto._();

  factory ResolveAppealDto([void updates(ResolveAppealDtoBuilder b)]) =
      _$ResolveAppealDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ResolveAppealDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ResolveAppealDto> get serializer =>
      _$ResolveAppealDtoSerializer();
}

class _$ResolveAppealDtoSerializer
    implements PrimitiveSerializer<ResolveAppealDto> {
  @override
  final Iterable<Type> types = const [ResolveAppealDto, _$ResolveAppealDto];

  @override
  final String wireName = r'ResolveAppealDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ResolveAppealDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'resolution';
    yield serializers.serialize(
      object.resolution,
      specifiedType: const FullType(ResolveAppealDtoResolutionEnum),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ResolveAppealDto object, {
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
    required ResolveAppealDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'resolution':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ResolveAppealDtoResolutionEnum,
                    ),
                  )
                  as ResolveAppealDtoResolutionEnum;
          result.resolution = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ResolveAppealDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ResolveAppealDtoBuilder();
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

class ResolveAppealDtoResolutionEnum extends EnumClass {
  /// Closed resolution of the appeal
  @BuiltValueEnumConst(wireName: r'CONFIRMED')
  static const ResolveAppealDtoResolutionEnum CONFIRMED =
      _$resolveAppealDtoResolutionEnum_CONFIRMED;

  /// Closed resolution of the appeal
  @BuiltValueEnumConst(wireName: r'REFERRED')
  static const ResolveAppealDtoResolutionEnum REFERRED =
      _$resolveAppealDtoResolutionEnum_REFERRED;

  static Serializer<ResolveAppealDtoResolutionEnum> get serializer =>
      _$resolveAppealDtoResolutionEnumSerializer;

  const ResolveAppealDtoResolutionEnum._(String name) : super(name);

  static BuiltSet<ResolveAppealDtoResolutionEnum> get values =>
      _$resolveAppealDtoResolutionEnumValues;
  static ResolveAppealDtoResolutionEnum valueOf(String name) =>
      _$resolveAppealDtoResolutionEnumValueOf(name);
}
