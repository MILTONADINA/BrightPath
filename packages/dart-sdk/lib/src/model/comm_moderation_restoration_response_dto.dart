//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/comm_moderation_step_response_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/comm_moderation_remedy_result_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'comm_moderation_restoration_response_dto.g.dart';

/// CommModerationRestorationResponseDto
///
/// Properties:
/// * [step]
/// * [remedies]
@BuiltValue()
abstract class CommModerationRestorationResponseDto
    implements
        Built<
          CommModerationRestorationResponseDto,
          CommModerationRestorationResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'step')
  CommModerationStepResponseDto get step;

  @BuiltValueField(wireName: r'remedies')
  BuiltList<CommModerationRemedyResultDto> get remedies;

  CommModerationRestorationResponseDto._();

  factory CommModerationRestorationResponseDto([
    void updates(CommModerationRestorationResponseDtoBuilder b),
  ]) = _$CommModerationRestorationResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CommModerationRestorationResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CommModerationRestorationResponseDto> get serializer =>
      _$CommModerationRestorationResponseDtoSerializer();
}

class _$CommModerationRestorationResponseDtoSerializer
    implements PrimitiveSerializer<CommModerationRestorationResponseDto> {
  @override
  final Iterable<Type> types = const [
    CommModerationRestorationResponseDto,
    _$CommModerationRestorationResponseDto,
  ];

  @override
  final String wireName = r'CommModerationRestorationResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CommModerationRestorationResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'step';
    yield serializers.serialize(
      object.step,
      specifiedType: const FullType(CommModerationStepResponseDto),
    );
    yield r'remedies';
    yield serializers.serialize(
      object.remedies,
      specifiedType: const FullType(BuiltList, [
        FullType(CommModerationRemedyResultDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CommModerationRestorationResponseDto object, {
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
    required CommModerationRestorationResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'step':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CommModerationStepResponseDto,
                    ),
                  )
                  as CommModerationStepResponseDto;
          result.step.replace(valueDes);
          break;
        case r'remedies':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(CommModerationRemedyResultDto),
                    ]),
                  )
                  as BuiltList<CommModerationRemedyResultDto>;
          result.remedies.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CommModerationRestorationResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CommModerationRestorationResponseDtoBuilder();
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
