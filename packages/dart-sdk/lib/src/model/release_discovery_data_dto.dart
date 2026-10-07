//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/release_discovery_operation_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'release_discovery_data_dto.g.dart';

/// ReleaseDiscoveryDataDto
///
/// Properties:
/// * [state]
/// * [authority] - A projection for navigation only; the server gate still decides every call.
/// * [manifestDigest]
/// * [generation]
/// * [operations] - Null when no profile is selected; never an empty stand-in.
@BuiltValue()
abstract class ReleaseDiscoveryDataDto
    implements Built<ReleaseDiscoveryDataDto, ReleaseDiscoveryDataDtoBuilder> {
  @BuiltValueField(wireName: r'state')
  ReleaseDiscoveryDataDtoStateEnum get state;
  // enum stateEnum {  PROFILE_SELECTED,  NO_PROFILE_SELECTED,  };

  /// A projection for navigation only; the server gate still decides every call.
  @BuiltValueField(wireName: r'authority')
  ReleaseDiscoveryDataDtoAuthorityEnum get authority;
  // enum authorityEnum {  UX_HINT_ONLY,  };

  @BuiltValueField(wireName: r'manifestDigest')
  String? get manifestDigest;

  @BuiltValueField(wireName: r'generation')
  num? get generation;

  /// Null when no profile is selected; never an empty stand-in.
  @BuiltValueField(wireName: r'operations')
  BuiltList<ReleaseDiscoveryOperationDto>? get operations;

  ReleaseDiscoveryDataDto._();

  factory ReleaseDiscoveryDataDto([
    void updates(ReleaseDiscoveryDataDtoBuilder b),
  ]) = _$ReleaseDiscoveryDataDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ReleaseDiscoveryDataDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ReleaseDiscoveryDataDto> get serializer =>
      _$ReleaseDiscoveryDataDtoSerializer();
}

class _$ReleaseDiscoveryDataDtoSerializer
    implements PrimitiveSerializer<ReleaseDiscoveryDataDto> {
  @override
  final Iterable<Type> types = const [
    ReleaseDiscoveryDataDto,
    _$ReleaseDiscoveryDataDto,
  ];

  @override
  final String wireName = r'ReleaseDiscoveryDataDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ReleaseDiscoveryDataDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(ReleaseDiscoveryDataDtoStateEnum),
    );
    yield r'authority';
    yield serializers.serialize(
      object.authority,
      specifiedType: const FullType(ReleaseDiscoveryDataDtoAuthorityEnum),
    );
    yield r'manifestDigest';
    yield object.manifestDigest == null
        ? null
        : serializers.serialize(
            object.manifestDigest,
            specifiedType: const FullType.nullable(String),
          );
    yield r'generation';
    yield object.generation == null
        ? null
        : serializers.serialize(
            object.generation,
            specifiedType: const FullType.nullable(num),
          );
    yield r'operations';
    yield object.operations == null
        ? null
        : serializers.serialize(
            object.operations,
            specifiedType: const FullType.nullable(BuiltList, [
              FullType(ReleaseDiscoveryOperationDto),
            ]),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    ReleaseDiscoveryDataDto object, {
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
    required ReleaseDiscoveryDataDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ReleaseDiscoveryDataDtoStateEnum,
                    ),
                  )
                  as ReleaseDiscoveryDataDtoStateEnum;
          result.state = valueDes;
          break;
        case r'authority':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ReleaseDiscoveryDataDtoAuthorityEnum,
                    ),
                  )
                  as ReleaseDiscoveryDataDtoAuthorityEnum;
          result.authority = valueDes;
          break;
        case r'manifestDigest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.manifestDigest = valueDes;
          break;
        case r'generation':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.generation = valueDes;
          break;
        case r'operations':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(BuiltList, [
                      FullType(ReleaseDiscoveryOperationDto),
                    ]),
                  )
                  as BuiltList<ReleaseDiscoveryOperationDto>?;
          if (valueDes == null) continue;
          result.operations.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ReleaseDiscoveryDataDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ReleaseDiscoveryDataDtoBuilder();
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

class ReleaseDiscoveryDataDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PROFILE_SELECTED')
  static const ReleaseDiscoveryDataDtoStateEnum PROFILE_SELECTED =
      _$releaseDiscoveryDataDtoStateEnum_PROFILE_SELECTED;
  @BuiltValueEnumConst(wireName: r'NO_PROFILE_SELECTED')
  static const ReleaseDiscoveryDataDtoStateEnum NO_PROFILE_SELECTED =
      _$releaseDiscoveryDataDtoStateEnum_NO_PROFILE_SELECTED;

  static Serializer<ReleaseDiscoveryDataDtoStateEnum> get serializer =>
      _$releaseDiscoveryDataDtoStateEnumSerializer;

  const ReleaseDiscoveryDataDtoStateEnum._(String name) : super(name);

  static BuiltSet<ReleaseDiscoveryDataDtoStateEnum> get values =>
      _$releaseDiscoveryDataDtoStateEnumValues;
  static ReleaseDiscoveryDataDtoStateEnum valueOf(String name) =>
      _$releaseDiscoveryDataDtoStateEnumValueOf(name);
}

class ReleaseDiscoveryDataDtoAuthorityEnum extends EnumClass {
  /// A projection for navigation only; the server gate still decides every call.
  @BuiltValueEnumConst(wireName: r'UX_HINT_ONLY')
  static const ReleaseDiscoveryDataDtoAuthorityEnum UX_HINT_ONLY =
      _$releaseDiscoveryDataDtoAuthorityEnum_UX_HINT_ONLY;

  static Serializer<ReleaseDiscoveryDataDtoAuthorityEnum> get serializer =>
      _$releaseDiscoveryDataDtoAuthorityEnumSerializer;

  const ReleaseDiscoveryDataDtoAuthorityEnum._(String name) : super(name);

  static BuiltSet<ReleaseDiscoveryDataDtoAuthorityEnum> get values =>
      _$releaseDiscoveryDataDtoAuthorityEnumValues;
  static ReleaseDiscoveryDataDtoAuthorityEnum valueOf(String name) =>
      _$releaseDiscoveryDataDtoAuthorityEnumValueOf(name);
}
