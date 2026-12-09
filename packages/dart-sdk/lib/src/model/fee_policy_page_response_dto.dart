//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/fee_policy_version_response_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/fee_policy_page_meta_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'fee_policy_page_response_dto.g.dart';

/// FeePolicyPageResponseDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class FeePolicyPageResponseDto
    implements
        Built<FeePolicyPageResponseDto, FeePolicyPageResponseDtoBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<FeePolicyVersionResponseDto> get data;

  @BuiltValueField(wireName: r'meta')
  FeePolicyPageMetaResponseDto get meta;

  FeePolicyPageResponseDto._();

  factory FeePolicyPageResponseDto([
    void updates(FeePolicyPageResponseDtoBuilder b),
  ]) = _$FeePolicyPageResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FeePolicyPageResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FeePolicyPageResponseDto> get serializer =>
      _$FeePolicyPageResponseDtoSerializer();
}

class _$FeePolicyPageResponseDtoSerializer
    implements PrimitiveSerializer<FeePolicyPageResponseDto> {
  @override
  final Iterable<Type> types = const [
    FeePolicyPageResponseDto,
    _$FeePolicyPageResponseDto,
  ];

  @override
  final String wireName = r'FeePolicyPageResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FeePolicyPageResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(FeePolicyVersionResponseDto),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(FeePolicyPageMetaResponseDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FeePolicyPageResponseDto object, {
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
    required FeePolicyPageResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(FeePolicyVersionResponseDto),
                    ]),
                  )
                  as BuiltList<FeePolicyVersionResponseDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(FeePolicyPageMetaResponseDto),
                  )
                  as FeePolicyPageMetaResponseDto;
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
  FeePolicyPageResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FeePolicyPageResponseDtoBuilder();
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
