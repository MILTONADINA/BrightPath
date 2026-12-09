//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_model_operation_access_response_dto.g.dart';

/// InstitutionModelOperationAccessResponseDto
///
/// Properties:
/// * [operation]
/// * [allowed]
/// * [refusal]
/// * [blockers] - Applicability blockers (cell, reason).
@BuiltValue()
abstract class InstitutionModelOperationAccessResponseDto
    implements
        Built<
          InstitutionModelOperationAccessResponseDto,
          InstitutionModelOperationAccessResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'operation')
  String get operation;

  @BuiltValueField(wireName: r'allowed')
  bool get allowed;

  @BuiltValueField(wireName: r'refusal')
  InstitutionModelOperationAccessResponseDtoRefusalEnum? get refusal;
  // enum refusalEnum {  row_not_activatable,  operation_not_admitted,  dependency_not_admitted,  };

  /// Applicability blockers (cell, reason).
  @BuiltValueField(wireName: r'blockers')
  BuiltList<JsonObject> get blockers;

  InstitutionModelOperationAccessResponseDto._();

  factory InstitutionModelOperationAccessResponseDto([
    void updates(InstitutionModelOperationAccessResponseDtoBuilder b),
  ]) = _$InstitutionModelOperationAccessResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionModelOperationAccessResponseDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionModelOperationAccessResponseDto>
  get serializer => _$InstitutionModelOperationAccessResponseDtoSerializer();
}

class _$InstitutionModelOperationAccessResponseDtoSerializer
    implements PrimitiveSerializer<InstitutionModelOperationAccessResponseDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionModelOperationAccessResponseDto,
    _$InstitutionModelOperationAccessResponseDto,
  ];

  @override
  final String wireName = r'InstitutionModelOperationAccessResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionModelOperationAccessResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'operation';
    yield serializers.serialize(
      object.operation,
      specifiedType: const FullType(String),
    );
    yield r'allowed';
    yield serializers.serialize(
      object.allowed,
      specifiedType: const FullType(bool),
    );
    yield r'refusal';
    yield object.refusal == null
        ? null
        : serializers.serialize(
            object.refusal,
            specifiedType: const FullType.nullable(
              InstitutionModelOperationAccessResponseDtoRefusalEnum,
            ),
          );
    yield r'blockers';
    yield serializers.serialize(
      object.blockers,
      specifiedType: const FullType(BuiltList, [FullType(JsonObject)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionModelOperationAccessResponseDto object, {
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
    required InstitutionModelOperationAccessResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'operation':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.operation = valueDes;
          break;
        case r'allowed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.allowed = valueDes;
          break;
        case r'refusal':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      InstitutionModelOperationAccessResponseDtoRefusalEnum,
                    ),
                  )
                  as InstitutionModelOperationAccessResponseDtoRefusalEnum?;
          if (valueDes == null) continue;
          result.refusal = valueDes;
          break;
        case r'blockers':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(JsonObject),
                    ]),
                  )
                  as BuiltList<JsonObject>;
          result.blockers.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  InstitutionModelOperationAccessResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionModelOperationAccessResponseDtoBuilder();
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

class InstitutionModelOperationAccessResponseDtoRefusalEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'row_not_activatable')
  static const InstitutionModelOperationAccessResponseDtoRefusalEnum
  rowNotActivatable =
      _$institutionModelOperationAccessResponseDtoRefusalEnum_rowNotActivatable;
  @BuiltValueEnumConst(wireName: r'operation_not_admitted')
  static const InstitutionModelOperationAccessResponseDtoRefusalEnum
  operationNotAdmitted =
      _$institutionModelOperationAccessResponseDtoRefusalEnum_operationNotAdmitted;
  @BuiltValueEnumConst(wireName: r'dependency_not_admitted')
  static const InstitutionModelOperationAccessResponseDtoRefusalEnum
  dependencyNotAdmitted =
      _$institutionModelOperationAccessResponseDtoRefusalEnum_dependencyNotAdmitted;

  static Serializer<InstitutionModelOperationAccessResponseDtoRefusalEnum>
  get serializer =>
      _$institutionModelOperationAccessResponseDtoRefusalEnumSerializer;

  const InstitutionModelOperationAccessResponseDtoRefusalEnum._(String name)
    : super(name);

  static BuiltSet<InstitutionModelOperationAccessResponseDtoRefusalEnum>
  get values => _$institutionModelOperationAccessResponseDtoRefusalEnumValues;
  static InstitutionModelOperationAccessResponseDtoRefusalEnum valueOf(
    String name,
  ) => _$institutionModelOperationAccessResponseDtoRefusalEnumValueOf(name);
}
