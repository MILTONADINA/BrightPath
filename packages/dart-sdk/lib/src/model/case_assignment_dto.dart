//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'case_assignment_dto.g.dart';

/// CaseAssignmentDto
///
/// Properties:
/// * [id]
/// * [caseId]
/// * [professionalPrincipalId]
/// * [effectiveFrom]
@BuiltValue()
abstract class CaseAssignmentDto
    implements Built<CaseAssignmentDto, CaseAssignmentDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'case_id')
  String get caseId;

  @BuiltValueField(wireName: r'professional_principal_id')
  String get professionalPrincipalId;

  @BuiltValueField(wireName: r'effective_from')
  DateTime get effectiveFrom;

  CaseAssignmentDto._();

  factory CaseAssignmentDto([void updates(CaseAssignmentDtoBuilder b)]) =
      _$CaseAssignmentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CaseAssignmentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CaseAssignmentDto> get serializer =>
      _$CaseAssignmentDtoSerializer();
}

class _$CaseAssignmentDtoSerializer
    implements PrimitiveSerializer<CaseAssignmentDto> {
  @override
  final Iterable<Type> types = const [CaseAssignmentDto, _$CaseAssignmentDto];

  @override
  final String wireName = r'CaseAssignmentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CaseAssignmentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'case_id';
    yield serializers.serialize(
      object.caseId,
      specifiedType: const FullType(String),
    );
    yield r'professional_principal_id';
    yield serializers.serialize(
      object.professionalPrincipalId,
      specifiedType: const FullType(String),
    );
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CaseAssignmentDto object, {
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
    required CaseAssignmentDtoBuilder result,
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
        case r'case_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.caseId = valueDes;
          break;
        case r'professional_principal_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.professionalPrincipalId = valueDes;
          break;
        case r'effective_from':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.effectiveFrom = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CaseAssignmentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CaseAssignmentDtoBuilder();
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
