//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_access_policy_values_dto.g.dart';

/// LmsAccessPolicyValuesDto
///
/// Properties:
/// * [purposes]
/// * [projections]
/// * [accommodationRules]
@BuiltValue()
abstract class LmsAccessPolicyValuesDto
    implements
        Built<LmsAccessPolicyValuesDto, LmsAccessPolicyValuesDtoBuilder> {
  @BuiltValueField(wireName: r'purposes')
  BuiltList<String> get purposes;

  @BuiltValueField(wireName: r'projections')
  BuiltList<String> get projections;

  @BuiltValueField(wireName: r'accommodationRules')
  BuiltList<String> get accommodationRules;

  LmsAccessPolicyValuesDto._();

  factory LmsAccessPolicyValuesDto(
          [void updates(LmsAccessPolicyValuesDtoBuilder b)]) =
      _$LmsAccessPolicyValuesDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsAccessPolicyValuesDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsAccessPolicyValuesDto> get serializer =>
      _$LmsAccessPolicyValuesDtoSerializer();
}

class _$LmsAccessPolicyValuesDtoSerializer
    implements PrimitiveSerializer<LmsAccessPolicyValuesDto> {
  @override
  final Iterable<Type> types = const [
    LmsAccessPolicyValuesDto,
    _$LmsAccessPolicyValuesDto
  ];

  @override
  final String wireName = r'LmsAccessPolicyValuesDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsAccessPolicyValuesDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'purposes';
    yield serializers.serialize(
      object.purposes,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'projections';
    yield serializers.serialize(
      object.projections,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'accommodationRules';
    yield serializers.serialize(
      object.accommodationRules,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsAccessPolicyValuesDto object, {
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
    required LmsAccessPolicyValuesDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'purposes':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(String)]),
          ) as BuiltList<String>;
          result.purposes.replace(valueDes);
          break;
        case r'projections':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(String)]),
          ) as BuiltList<String>;
          result.projections.replace(valueDes);
          break;
        case r'accommodationRules':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(String)]),
          ) as BuiltList<String>;
          result.accommodationRules.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsAccessPolicyValuesDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsAccessPolicyValuesDtoBuilder();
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
