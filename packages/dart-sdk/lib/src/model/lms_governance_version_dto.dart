//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_governance_version_dto.g.dart';

/// LmsGovernanceVersionDto
///
/// Properties:
/// * [id]
/// * [version]
/// * [state]
/// * [profileVersion]
/// * [artifactRef]
/// * [effectiveFrom]
/// * [effectiveTo]
/// * [values]
@BuiltValue()
abstract class LmsGovernanceVersionDto
    implements Built<LmsGovernanceVersionDto, LmsGovernanceVersionDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'state')
  LmsGovernanceVersionDtoStateEnum get state;
  // enum stateEnum {  published,  withdrawn,  };

  @BuiltValueField(wireName: r'profileVersion')
  String get profileVersion;

  @BuiltValueField(wireName: r'artifactRef')
  String get artifactRef;

  @BuiltValueField(wireName: r'effectiveFrom')
  DateTime get effectiveFrom;

  @BuiltValueField(wireName: r'effectiveTo')
  DateTime get effectiveTo;

  @BuiltValueField(wireName: r'values')
  JsonObject get values;

  LmsGovernanceVersionDto._();

  factory LmsGovernanceVersionDto(
          [void updates(LmsGovernanceVersionDtoBuilder b)]) =
      _$LmsGovernanceVersionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsGovernanceVersionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsGovernanceVersionDto> get serializer =>
      _$LmsGovernanceVersionDtoSerializer();
}

class _$LmsGovernanceVersionDtoSerializer
    implements PrimitiveSerializer<LmsGovernanceVersionDto> {
  @override
  final Iterable<Type> types = const [
    LmsGovernanceVersionDto,
    _$LmsGovernanceVersionDto
  ];

  @override
  final String wireName = r'LmsGovernanceVersionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsGovernanceVersionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(LmsGovernanceVersionDtoStateEnum),
    );
    yield r'profileVersion';
    yield serializers.serialize(
      object.profileVersion,
      specifiedType: const FullType(String),
    );
    yield r'artifactRef';
    yield serializers.serialize(
      object.artifactRef,
      specifiedType: const FullType(String),
    );
    yield r'effectiveFrom';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(DateTime),
    );
    yield r'effectiveTo';
    yield serializers.serialize(
      object.effectiveTo,
      specifiedType: const FullType(DateTime),
    );
    yield r'values';
    yield serializers.serialize(
      object.values,
      specifiedType: const FullType(JsonObject),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsGovernanceVersionDto object, {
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
    required LmsGovernanceVersionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.version = valueDes;
          break;
        case r'state':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(LmsGovernanceVersionDtoStateEnum),
          ) as LmsGovernanceVersionDtoStateEnum;
          result.state = valueDes;
          break;
        case r'profileVersion':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.profileVersion = valueDes;
          break;
        case r'artifactRef':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.artifactRef = valueDes;
          break;
        case r'effectiveFrom':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.effectiveFrom = valueDes;
          break;
        case r'effectiveTo':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.effectiveTo = valueDes;
          break;
        case r'values':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(JsonObject),
          ) as JsonObject;
          result.values = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsGovernanceVersionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsGovernanceVersionDtoBuilder();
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

class LmsGovernanceVersionDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'published')
  static const LmsGovernanceVersionDtoStateEnum published =
      _$lmsGovernanceVersionDtoStateEnum_published;
  @BuiltValueEnumConst(wireName: r'withdrawn')
  static const LmsGovernanceVersionDtoStateEnum withdrawn =
      _$lmsGovernanceVersionDtoStateEnum_withdrawn;

  static Serializer<LmsGovernanceVersionDtoStateEnum> get serializer =>
      _$lmsGovernanceVersionDtoStateEnumSerializer;

  const LmsGovernanceVersionDtoStateEnum._(String name) : super(name);

  static BuiltSet<LmsGovernanceVersionDtoStateEnum> get values =>
      _$lmsGovernanceVersionDtoStateEnumValues;
  static LmsGovernanceVersionDtoStateEnum valueOf(String name) =>
      _$lmsGovernanceVersionDtoStateEnumValueOf(name);
}
