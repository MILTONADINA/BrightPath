//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/comm_moderation_remedy_target_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'comm_moderation_remedy_targets_response_dto.g.dart';

/// CommModerationRemedyTargetsResponseDto
///
/// Properties:
/// * [data]
/// * [complete] - False when a source held more than its bound of 100
@BuiltValue()
abstract class CommModerationRemedyTargetsResponseDto
    implements
        Built<CommModerationRemedyTargetsResponseDto,
            CommModerationRemedyTargetsResponseDtoBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<CommModerationRemedyTargetDto> get data;

  /// False when a source held more than its bound of 100
  @BuiltValueField(wireName: r'complete')
  bool get complete;

  CommModerationRemedyTargetsResponseDto._();

  factory CommModerationRemedyTargetsResponseDto(
          [void updates(CommModerationRemedyTargetsResponseDtoBuilder b)]) =
      _$CommModerationRemedyTargetsResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CommModerationRemedyTargetsResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CommModerationRemedyTargetsResponseDto> get serializer =>
      _$CommModerationRemedyTargetsResponseDtoSerializer();
}

class _$CommModerationRemedyTargetsResponseDtoSerializer
    implements PrimitiveSerializer<CommModerationRemedyTargetsResponseDto> {
  @override
  final Iterable<Type> types = const [
    CommModerationRemedyTargetsResponseDto,
    _$CommModerationRemedyTargetsResponseDto
  ];

  @override
  final String wireName = r'CommModerationRemedyTargetsResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CommModerationRemedyTargetsResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType:
          const FullType(BuiltList, [FullType(CommModerationRemedyTargetDto)]),
    );
    yield r'complete';
    yield serializers.serialize(
      object.complete,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CommModerationRemedyTargetsResponseDto object, {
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
    required CommModerationRemedyTargetsResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(CommModerationRemedyTargetDto)]),
          ) as BuiltList<CommModerationRemedyTargetDto>;
          result.data.replace(valueDes);
          break;
        case r'complete':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.complete = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CommModerationRemedyTargetsResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CommModerationRemedyTargetsResponseDtoBuilder();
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
