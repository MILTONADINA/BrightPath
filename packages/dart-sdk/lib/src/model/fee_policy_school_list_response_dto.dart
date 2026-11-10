//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/fee_policy_school_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'fee_policy_school_list_response_dto.g.dart';

/// FeePolicySchoolListResponseDto
///
/// Properties:
/// * [data]
@BuiltValue()
abstract class FeePolicySchoolListResponseDto
    implements
        Built<
          FeePolicySchoolListResponseDto,
          FeePolicySchoolListResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<FeePolicySchoolDto> get data;

  FeePolicySchoolListResponseDto._();

  factory FeePolicySchoolListResponseDto([
    void updates(FeePolicySchoolListResponseDtoBuilder b),
  ]) = _$FeePolicySchoolListResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FeePolicySchoolListResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FeePolicySchoolListResponseDto> get serializer =>
      _$FeePolicySchoolListResponseDtoSerializer();
}

class _$FeePolicySchoolListResponseDtoSerializer
    implements PrimitiveSerializer<FeePolicySchoolListResponseDto> {
  @override
  final Iterable<Type> types = const [
    FeePolicySchoolListResponseDto,
    _$FeePolicySchoolListResponseDto,
  ];

  @override
  final String wireName = r'FeePolicySchoolListResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FeePolicySchoolListResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [FullType(FeePolicySchoolDto)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FeePolicySchoolListResponseDto object, {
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
    required FeePolicySchoolListResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [
              FullType(FeePolicySchoolDto),
            ]),
          ) as BuiltList<FeePolicySchoolDto>;
          result.data.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FeePolicySchoolListResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FeePolicySchoolListResponseDtoBuilder();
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
