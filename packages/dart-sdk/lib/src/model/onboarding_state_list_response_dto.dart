//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/onboarding_page_meta_dto.dart';
import 'package:brightpath_api/src/model/onboarding_state_row_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'onboarding_state_list_response_dto.g.dart';

/// OnboardingStateListResponseDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class OnboardingStateListResponseDto
    implements
        Built<
          OnboardingStateListResponseDto,
          OnboardingStateListResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<OnboardingStateRowResponseDto> get data;

  @BuiltValueField(wireName: r'meta')
  OnboardingPageMetaDto get meta;

  OnboardingStateListResponseDto._();

  factory OnboardingStateListResponseDto([
    void updates(OnboardingStateListResponseDtoBuilder b),
  ]) = _$OnboardingStateListResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(OnboardingStateListResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<OnboardingStateListResponseDto> get serializer =>
      _$OnboardingStateListResponseDtoSerializer();
}

class _$OnboardingStateListResponseDtoSerializer
    implements PrimitiveSerializer<OnboardingStateListResponseDto> {
  @override
  final Iterable<Type> types = const [
    OnboardingStateListResponseDto,
    _$OnboardingStateListResponseDto,
  ];

  @override
  final String wireName = r'OnboardingStateListResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    OnboardingStateListResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(OnboardingStateRowResponseDto),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(OnboardingPageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    OnboardingStateListResponseDto object, {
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
    required OnboardingStateListResponseDtoBuilder result,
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
                      FullType(OnboardingStateRowResponseDto),
                    ]),
                  )
                  as BuiltList<OnboardingStateRowResponseDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(OnboardingPageMetaDto),
                  )
                  as OnboardingPageMetaDto;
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
  OnboardingStateListResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = OnboardingStateListResponseDtoBuilder();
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
