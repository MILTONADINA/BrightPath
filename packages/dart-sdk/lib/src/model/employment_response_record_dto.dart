//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'employment_response_record_dto.g.dart';

/// EmploymentResponseRecordDto
///
/// Properties:
/// * [id]
/// * [staffId]
/// * [responseKind]
/// * [findingId]
/// * [redundancyProposalId]
/// * [receivedAt]
@BuiltValue()
abstract class EmploymentResponseRecordDto
    implements
        Built<EmploymentResponseRecordDto, EmploymentResponseRecordDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'staff_id')
  String get staffId;

  @BuiltValueField(wireName: r'response_kind')
  EmploymentResponseRecordDtoResponseKindEnum get responseKind;
  // enum responseKindEnum {  response,  accommodation_request,  };

  @BuiltValueField(wireName: r'finding_id')
  String? get findingId;

  @BuiltValueField(wireName: r'redundancy_proposal_id')
  String? get redundancyProposalId;

  @BuiltValueField(wireName: r'received_at')
  DateTime get receivedAt;

  EmploymentResponseRecordDto._();

  factory EmploymentResponseRecordDto([
    void updates(EmploymentResponseRecordDtoBuilder b),
  ]) = _$EmploymentResponseRecordDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EmploymentResponseRecordDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmploymentResponseRecordDto> get serializer =>
      _$EmploymentResponseRecordDtoSerializer();
}

class _$EmploymentResponseRecordDtoSerializer
    implements PrimitiveSerializer<EmploymentResponseRecordDto> {
  @override
  final Iterable<Type> types = const [
    EmploymentResponseRecordDto,
    _$EmploymentResponseRecordDto,
  ];

  @override
  final String wireName = r'EmploymentResponseRecordDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmploymentResponseRecordDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'staff_id';
    yield serializers.serialize(
      object.staffId,
      specifiedType: const FullType(String),
    );
    yield r'response_kind';
    yield serializers.serialize(
      object.responseKind,
      specifiedType: const FullType(
        EmploymentResponseRecordDtoResponseKindEnum,
      ),
    );
    yield r'finding_id';
    yield object.findingId == null
        ? null
        : serializers.serialize(
            object.findingId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'redundancy_proposal_id';
    yield object.redundancyProposalId == null
        ? null
        : serializers.serialize(
            object.redundancyProposalId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'received_at';
    yield serializers.serialize(
      object.receivedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EmploymentResponseRecordDto object, {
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
    required EmploymentResponseRecordDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'staff_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.staffId = valueDes;
          break;
        case r'response_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      EmploymentResponseRecordDtoResponseKindEnum,
                    ),
                  )
                  as EmploymentResponseRecordDtoResponseKindEnum;
          result.responseKind = valueDes;
          break;
        case r'finding_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.findingId = valueDes;
          break;
        case r'redundancy_proposal_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.redundancyProposalId = valueDes;
          break;
        case r'received_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.receivedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EmploymentResponseRecordDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EmploymentResponseRecordDtoBuilder();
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

class EmploymentResponseRecordDtoResponseKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'response')
  static const EmploymentResponseRecordDtoResponseKindEnum response =
      _$employmentResponseRecordDtoResponseKindEnum_response;
  @BuiltValueEnumConst(wireName: r'accommodation_request')
  static const EmploymentResponseRecordDtoResponseKindEnum
  accommodationRequest =
      _$employmentResponseRecordDtoResponseKindEnum_accommodationRequest;

  static Serializer<EmploymentResponseRecordDtoResponseKindEnum>
  get serializer => _$employmentResponseRecordDtoResponseKindEnumSerializer;

  const EmploymentResponseRecordDtoResponseKindEnum._(String name)
    : super(name);

  static BuiltSet<EmploymentResponseRecordDtoResponseKindEnum> get values =>
      _$employmentResponseRecordDtoResponseKindEnumValues;
  static EmploymentResponseRecordDtoResponseKindEnum valueOf(String name) =>
      _$employmentResponseRecordDtoResponseKindEnumValueOf(name);
}
