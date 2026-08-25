//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/parent_consent_decision_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'parent_consent_batch_dto.g.dart';

/// ParentConsentBatchDto
///
/// Properties:
/// * [decisions]
@BuiltValue()
abstract class ParentConsentBatchDto
    implements Built<ParentConsentBatchDto, ParentConsentBatchDtoBuilder> {
  @BuiltValueField(wireName: r'decisions')
  BuiltList<ParentConsentDecisionDto> get decisions;

  ParentConsentBatchDto._();

  factory ParentConsentBatchDto([
    void updates(ParentConsentBatchDtoBuilder b),
  ]) = _$ParentConsentBatchDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ParentConsentBatchDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ParentConsentBatchDto> get serializer =>
      _$ParentConsentBatchDtoSerializer();
}

class _$ParentConsentBatchDtoSerializer
    implements PrimitiveSerializer<ParentConsentBatchDto> {
  @override
  final Iterable<Type> types = const [
    ParentConsentBatchDto,
    _$ParentConsentBatchDto,
  ];

  @override
  final String wireName = r'ParentConsentBatchDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ParentConsentBatchDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'decisions';
    yield serializers.serialize(
      object.decisions,
      specifiedType: const FullType(BuiltList, [
        FullType(ParentConsentDecisionDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ParentConsentBatchDto object, {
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
    required ParentConsentBatchDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'decisions':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(ParentConsentDecisionDto),
                    ]),
                  )
                  as BuiltList<ParentConsentDecisionDto>;
          result.decisions.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ParentConsentBatchDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ParentConsentBatchDtoBuilder();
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
