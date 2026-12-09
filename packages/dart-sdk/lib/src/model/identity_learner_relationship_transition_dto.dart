//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'identity_learner_relationship_transition_dto.g.dart';

/// IdentityLearnerRelationshipTransitionDto
///
/// Properties:
/// * [intentId] - Client intent id (zero-or-one effect)
/// * [transition]
/// * [expectedVersion] - Version the caller last read (compare-and-set)
/// * [effectiveTo] - New exclusive end (narrow only)
/// * [evidenceRef] - Opaque evidence reference for this transition
@BuiltValue()
abstract class IdentityLearnerRelationshipTransitionDto
    implements
        Built<
          IdentityLearnerRelationshipTransitionDto,
          IdentityLearnerRelationshipTransitionDtoBuilder
        > {
  /// Client intent id (zero-or-one effect)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'transition')
  IdentityLearnerRelationshipTransitionDtoTransitionEnum get transition;
  // enum transitionEnum {  narrow,  dispute,  supersede,  };

  /// Version the caller last read (compare-and-set)
  @BuiltValueField(wireName: r'expected_version')
  num get expectedVersion;

  /// New exclusive end (narrow only)
  @BuiltValueField(wireName: r'effective_to')
  String? get effectiveTo;

  /// Opaque evidence reference for this transition
  @BuiltValueField(wireName: r'evidence_ref')
  String? get evidenceRef;

  IdentityLearnerRelationshipTransitionDto._();

  factory IdentityLearnerRelationshipTransitionDto([
    void updates(IdentityLearnerRelationshipTransitionDtoBuilder b),
  ]) = _$IdentityLearnerRelationshipTransitionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(IdentityLearnerRelationshipTransitionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<IdentityLearnerRelationshipTransitionDto> get serializer =>
      _$IdentityLearnerRelationshipTransitionDtoSerializer();
}

class _$IdentityLearnerRelationshipTransitionDtoSerializer
    implements PrimitiveSerializer<IdentityLearnerRelationshipTransitionDto> {
  @override
  final Iterable<Type> types = const [
    IdentityLearnerRelationshipTransitionDto,
    _$IdentityLearnerRelationshipTransitionDto,
  ];

  @override
  final String wireName = r'IdentityLearnerRelationshipTransitionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    IdentityLearnerRelationshipTransitionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'transition';
    yield serializers.serialize(
      object.transition,
      specifiedType: const FullType(
        IdentityLearnerRelationshipTransitionDtoTransitionEnum,
      ),
    );
    yield r'expected_version';
    yield serializers.serialize(
      object.expectedVersion,
      specifiedType: const FullType(num),
    );
    if (object.effectiveTo != null) {
      yield r'effective_to';
      yield serializers.serialize(
        object.effectiveTo,
        specifiedType: const FullType(String),
      );
    }
    if (object.evidenceRef != null) {
      yield r'evidence_ref';
      yield serializers.serialize(
        object.evidenceRef,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    IdentityLearnerRelationshipTransitionDto object, {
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
    required IdentityLearnerRelationshipTransitionDtoBuilder result,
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
        case r'transition':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      IdentityLearnerRelationshipTransitionDtoTransitionEnum,
                    ),
                  )
                  as IdentityLearnerRelationshipTransitionDtoTransitionEnum;
          result.transition = valueDes;
          break;
        case r'expected_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.expectedVersion = valueDes;
          break;
        case r'effective_to':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.effectiveTo = valueDes;
          break;
        case r'evidence_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.evidenceRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  IdentityLearnerRelationshipTransitionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = IdentityLearnerRelationshipTransitionDtoBuilder();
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

class IdentityLearnerRelationshipTransitionDtoTransitionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'narrow')
  static const IdentityLearnerRelationshipTransitionDtoTransitionEnum narrow =
      _$identityLearnerRelationshipTransitionDtoTransitionEnum_narrow;
  @BuiltValueEnumConst(wireName: r'dispute')
  static const IdentityLearnerRelationshipTransitionDtoTransitionEnum dispute =
      _$identityLearnerRelationshipTransitionDtoTransitionEnum_dispute;
  @BuiltValueEnumConst(wireName: r'supersede')
  static const IdentityLearnerRelationshipTransitionDtoTransitionEnum
  supersede =
      _$identityLearnerRelationshipTransitionDtoTransitionEnum_supersede;

  static Serializer<IdentityLearnerRelationshipTransitionDtoTransitionEnum>
  get serializer =>
      _$identityLearnerRelationshipTransitionDtoTransitionEnumSerializer;

  const IdentityLearnerRelationshipTransitionDtoTransitionEnum._(String name)
    : super(name);

  static BuiltSet<IdentityLearnerRelationshipTransitionDtoTransitionEnum>
  get values => _$identityLearnerRelationshipTransitionDtoTransitionEnumValues;
  static IdentityLearnerRelationshipTransitionDtoTransitionEnum valueOf(
    String name,
  ) => _$identityLearnerRelationshipTransitionDtoTransitionEnumValueOf(name);
}
