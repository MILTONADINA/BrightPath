//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/comm_moderation_remedy_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'comm_moderation_restore_dto.g.dart';

/// CommModerationRestoreDto
///
/// Properties:
/// * [intentId] - Idempotency key for this step
/// * [reasons] - Plain-language reasons recorded with the step
/// * [remedies]
@BuiltValue()
abstract class CommModerationRestoreDto
    implements
        Built<CommModerationRestoreDto, CommModerationRestoreDtoBuilder> {
  /// Idempotency key for this step
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Plain-language reasons recorded with the step
  @BuiltValueField(wireName: r'reasons')
  String get reasons;

  @BuiltValueField(wireName: r'remedies')
  BuiltList<CommModerationRemedyDto> get remedies;

  CommModerationRestoreDto._();

  factory CommModerationRestoreDto([
    void updates(CommModerationRestoreDtoBuilder b),
  ]) = _$CommModerationRestoreDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CommModerationRestoreDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CommModerationRestoreDto> get serializer =>
      _$CommModerationRestoreDtoSerializer();
}

class _$CommModerationRestoreDtoSerializer
    implements PrimitiveSerializer<CommModerationRestoreDto> {
  @override
  final Iterable<Type> types = const [
    CommModerationRestoreDto,
    _$CommModerationRestoreDto,
  ];

  @override
  final String wireName = r'CommModerationRestoreDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CommModerationRestoreDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'reasons';
    yield serializers.serialize(
      object.reasons,
      specifiedType: const FullType(String),
    );
    yield r'remedies';
    yield serializers.serialize(
      object.remedies,
      specifiedType: const FullType(BuiltList, [
        FullType(CommModerationRemedyDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CommModerationRestoreDto object, {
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
    required CommModerationRestoreDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'reasons':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reasons = valueDes;
          break;
        case r'remedies':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(CommModerationRemedyDto),
                    ]),
                  )
                  as BuiltList<CommModerationRemedyDto>;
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
  CommModerationRestoreDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CommModerationRestoreDtoBuilder();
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
