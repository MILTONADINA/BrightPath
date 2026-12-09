//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'employment_response_submit_dto.g.dart';

/// EmploymentResponseSubmitDto
///
/// Properties:
/// * [intentId] - Client-generated intent id; a replay returns the same response
/// * [responseKind]
/// * [findingId] - Finding the response concerns
/// * [redundancyProposalId] - Redundancy proposal the response concerns
/// * [responseRef] - Reference to the response record (no response text)
@BuiltValue()
abstract class EmploymentResponseSubmitDto
    implements
        Built<EmploymentResponseSubmitDto, EmploymentResponseSubmitDtoBuilder> {
  /// Client-generated intent id; a replay returns the same response
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'response_kind')
  EmploymentResponseSubmitDtoResponseKindEnum get responseKind;
  // enum responseKindEnum {  response,  accommodation_request,  };

  /// Finding the response concerns
  @BuiltValueField(wireName: r'finding_id')
  String? get findingId;

  /// Redundancy proposal the response concerns
  @BuiltValueField(wireName: r'redundancy_proposal_id')
  String? get redundancyProposalId;

  /// Reference to the response record (no response text)
  @BuiltValueField(wireName: r'response_ref')
  String get responseRef;

  EmploymentResponseSubmitDto._();

  factory EmploymentResponseSubmitDto([
    void updates(EmploymentResponseSubmitDtoBuilder b),
  ]) = _$EmploymentResponseSubmitDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EmploymentResponseSubmitDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmploymentResponseSubmitDto> get serializer =>
      _$EmploymentResponseSubmitDtoSerializer();
}

class _$EmploymentResponseSubmitDtoSerializer
    implements PrimitiveSerializer<EmploymentResponseSubmitDto> {
  @override
  final Iterable<Type> types = const [
    EmploymentResponseSubmitDto,
    _$EmploymentResponseSubmitDto,
  ];

  @override
  final String wireName = r'EmploymentResponseSubmitDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmploymentResponseSubmitDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'response_kind';
    yield serializers.serialize(
      object.responseKind,
      specifiedType: const FullType(
        EmploymentResponseSubmitDtoResponseKindEnum,
      ),
    );
    if (object.findingId != null) {
      yield r'finding_id';
      yield serializers.serialize(
        object.findingId,
        specifiedType: const FullType(String),
      );
    }
    if (object.redundancyProposalId != null) {
      yield r'redundancy_proposal_id';
      yield serializers.serialize(
        object.redundancyProposalId,
        specifiedType: const FullType(String),
      );
    }
    yield r'response_ref';
    yield serializers.serialize(
      object.responseRef,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EmploymentResponseSubmitDto object, {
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
    required EmploymentResponseSubmitDtoBuilder result,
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
        case r'response_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      EmploymentResponseSubmitDtoResponseKindEnum,
                    ),
                  )
                  as EmploymentResponseSubmitDtoResponseKindEnum;
          result.responseKind = valueDes;
          break;
        case r'finding_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.findingId = valueDes;
          break;
        case r'redundancy_proposal_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.redundancyProposalId = valueDes;
          break;
        case r'response_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.responseRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EmploymentResponseSubmitDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EmploymentResponseSubmitDtoBuilder();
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

class EmploymentResponseSubmitDtoResponseKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'response')
  static const EmploymentResponseSubmitDtoResponseKindEnum response =
      _$employmentResponseSubmitDtoResponseKindEnum_response;
  @BuiltValueEnumConst(wireName: r'accommodation_request')
  static const EmploymentResponseSubmitDtoResponseKindEnum
  accommodationRequest =
      _$employmentResponseSubmitDtoResponseKindEnum_accommodationRequest;

  static Serializer<EmploymentResponseSubmitDtoResponseKindEnum>
  get serializer => _$employmentResponseSubmitDtoResponseKindEnumSerializer;

  const EmploymentResponseSubmitDtoResponseKindEnum._(String name)
    : super(name);

  static BuiltSet<EmploymentResponseSubmitDtoResponseKindEnum> get values =>
      _$employmentResponseSubmitDtoResponseKindEnumValues;
  static EmploymentResponseSubmitDtoResponseKindEnum valueOf(String name) =>
      _$employmentResponseSubmitDtoResponseKindEnumValueOf(name);
}
