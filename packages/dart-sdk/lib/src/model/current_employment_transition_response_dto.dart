//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/current_employment_transition_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'current_employment_transition_response_dto.g.dart';

/// CurrentEmploymentTransitionResponseDto
///
/// Properties:
/// * [current]
@BuiltValue()
abstract class CurrentEmploymentTransitionResponseDto
    implements
        Built<CurrentEmploymentTransitionResponseDto,
            CurrentEmploymentTransitionResponseDtoBuilder> {
  @BuiltValueField(wireName: r'current')
  CurrentEmploymentTransitionView? get current;

  CurrentEmploymentTransitionResponseDto._();

  factory CurrentEmploymentTransitionResponseDto(
          [void updates(CurrentEmploymentTransitionResponseDtoBuilder b)]) =
      _$CurrentEmploymentTransitionResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CurrentEmploymentTransitionResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CurrentEmploymentTransitionResponseDto> get serializer =>
      _$CurrentEmploymentTransitionResponseDtoSerializer();
}

class _$CurrentEmploymentTransitionResponseDtoSerializer
    implements PrimitiveSerializer<CurrentEmploymentTransitionResponseDto> {
  @override
  final Iterable<Type> types = const [
    CurrentEmploymentTransitionResponseDto,
    _$CurrentEmploymentTransitionResponseDto
  ];

  @override
  final String wireName = r'CurrentEmploymentTransitionResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CurrentEmploymentTransitionResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'current';
    yield object.current == null
        ? null
        : serializers.serialize(
            object.current,
            specifiedType:
                const FullType.nullable(CurrentEmploymentTransitionView),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    CurrentEmploymentTransitionResponseDto object, {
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
    required CurrentEmploymentTransitionResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'current':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType.nullable(CurrentEmploymentTransitionView),
          ) as CurrentEmploymentTransitionView?;
          if (valueDes == null) continue;
          result.current.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CurrentEmploymentTransitionResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CurrentEmploymentTransitionResponseDtoBuilder();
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
