//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'school_contract_dto.g.dart';

/// SchoolContractDto
///
/// Properties:
/// * [school]
/// * [features]
/// * [featuresNext] - Send as features_after for the rest
/// * [planCode]
/// * [status]
/// * [startedAt]
/// * [expiresAt]
/// * [inForce]
@BuiltValue()
abstract class SchoolContractDto
    implements Built<SchoolContractDto, SchoolContractDtoBuilder> {
  @BuiltValueField(wireName: r'school')
  String get school;

  @BuiltValueField(wireName: r'features')
  BuiltList<String> get features;

  /// Send as features_after for the rest
  @BuiltValueField(wireName: r'features_next')
  String? get featuresNext;

  @BuiltValueField(wireName: r'plan_code')
  String get planCode;

  @BuiltValueField(wireName: r'status')
  String get status;

  @BuiltValueField(wireName: r'started_at')
  DateTime get startedAt;

  @BuiltValueField(wireName: r'expires_at')
  DateTime get expiresAt;

  @BuiltValueField(wireName: r'in_force')
  bool get inForce;

  SchoolContractDto._();

  factory SchoolContractDto([void updates(SchoolContractDtoBuilder b)]) =
      _$SchoolContractDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SchoolContractDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SchoolContractDto> get serializer =>
      _$SchoolContractDtoSerializer();
}

class _$SchoolContractDtoSerializer
    implements PrimitiveSerializer<SchoolContractDto> {
  @override
  final Iterable<Type> types = const [SchoolContractDto, _$SchoolContractDto];

  @override
  final String wireName = r'SchoolContractDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SchoolContractDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'school';
    yield serializers.serialize(
      object.school,
      specifiedType: const FullType(String),
    );
    yield r'features';
    yield serializers.serialize(
      object.features,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'features_next';
    yield object.featuresNext == null
        ? null
        : serializers.serialize(
            object.featuresNext,
            specifiedType: const FullType.nullable(String),
          );
    yield r'plan_code';
    yield serializers.serialize(
      object.planCode,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(String),
    );
    yield r'started_at';
    yield serializers.serialize(
      object.startedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'expires_at';
    yield serializers.serialize(
      object.expiresAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'in_force';
    yield serializers.serialize(
      object.inForce,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SchoolContractDto object, {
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
    required SchoolContractDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'school':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.school = valueDes;
          break;
        case r'features':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(String)]),
          ) as BuiltList<String>;
          result.features.replace(valueDes);
          break;
        case r'features_next':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.featuresNext = valueDes;
          break;
        case r'plan_code':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.planCode = valueDes;
          break;
        case r'status':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.status = valueDes;
          break;
        case r'started_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.startedAt = valueDes;
          break;
        case r'expires_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.expiresAt = valueDes;
          break;
        case r'in_force':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.inForce = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SchoolContractDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SchoolContractDtoBuilder();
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
