//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'complete_employment_investigation_dto.g.dart';

/// CompleteEmploymentInvestigationDto
///
/// Properties:
/// * [intentId] - Client-generated intent id; a replay returns the same completion
@BuiltValue()
abstract class CompleteEmploymentInvestigationDto
    implements
        Built<
          CompleteEmploymentInvestigationDto,
          CompleteEmploymentInvestigationDtoBuilder
        > {
  /// Client-generated intent id; a replay returns the same completion
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  CompleteEmploymentInvestigationDto._();

  factory CompleteEmploymentInvestigationDto([
    void updates(CompleteEmploymentInvestigationDtoBuilder b),
  ]) = _$CompleteEmploymentInvestigationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CompleteEmploymentInvestigationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CompleteEmploymentInvestigationDto> get serializer =>
      _$CompleteEmploymentInvestigationDtoSerializer();
}

class _$CompleteEmploymentInvestigationDtoSerializer
    implements PrimitiveSerializer<CompleteEmploymentInvestigationDto> {
  @override
  final Iterable<Type> types = const [
    CompleteEmploymentInvestigationDto,
    _$CompleteEmploymentInvestigationDto,
  ];

  @override
  final String wireName = r'CompleteEmploymentInvestigationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CompleteEmploymentInvestigationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CompleteEmploymentInvestigationDto object, {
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
    required CompleteEmploymentInvestigationDtoBuilder result,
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CompleteEmploymentInvestigationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CompleteEmploymentInvestigationDtoBuilder();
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
