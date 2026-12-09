//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'employment_case_status_dto.g.dart';

/// EmploymentCaseStatusDto
///
/// Properties:
/// * [id]
/// * [state]
/// * [receivedOn]
@BuiltValue()
abstract class EmploymentCaseStatusDto
    implements Built<EmploymentCaseStatusDto, EmploymentCaseStatusDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'state')
  EmploymentCaseStatusDtoStateEnum get state;
  // enum stateEnum {  received,  routed,  investigation_opened,  decision_recorded,  appeal_opened,  };

  @BuiltValueField(wireName: r'received_on')
  Date get receivedOn;

  EmploymentCaseStatusDto._();

  factory EmploymentCaseStatusDto([
    void updates(EmploymentCaseStatusDtoBuilder b),
  ]) = _$EmploymentCaseStatusDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EmploymentCaseStatusDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmploymentCaseStatusDto> get serializer =>
      _$EmploymentCaseStatusDtoSerializer();
}

class _$EmploymentCaseStatusDtoSerializer
    implements PrimitiveSerializer<EmploymentCaseStatusDto> {
  @override
  final Iterable<Type> types = const [
    EmploymentCaseStatusDto,
    _$EmploymentCaseStatusDto,
  ];

  @override
  final String wireName = r'EmploymentCaseStatusDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmploymentCaseStatusDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(EmploymentCaseStatusDtoStateEnum),
    );
    yield r'received_on';
    yield serializers.serialize(
      object.receivedOn,
      specifiedType: const FullType(Date),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EmploymentCaseStatusDto object, {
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
    required EmploymentCaseStatusDtoBuilder result,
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
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      EmploymentCaseStatusDtoStateEnum,
                    ),
                  )
                  as EmploymentCaseStatusDtoStateEnum;
          result.state = valueDes;
          break;
        case r'received_on':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(Date),
                  )
                  as Date;
          result.receivedOn = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EmploymentCaseStatusDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EmploymentCaseStatusDtoBuilder();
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

class EmploymentCaseStatusDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'received')
  static const EmploymentCaseStatusDtoStateEnum received =
      _$employmentCaseStatusDtoStateEnum_received;
  @BuiltValueEnumConst(wireName: r'routed')
  static const EmploymentCaseStatusDtoStateEnum routed =
      _$employmentCaseStatusDtoStateEnum_routed;
  @BuiltValueEnumConst(wireName: r'investigation_opened')
  static const EmploymentCaseStatusDtoStateEnum investigationOpened =
      _$employmentCaseStatusDtoStateEnum_investigationOpened;
  @BuiltValueEnumConst(wireName: r'decision_recorded')
  static const EmploymentCaseStatusDtoStateEnum decisionRecorded =
      _$employmentCaseStatusDtoStateEnum_decisionRecorded;
  @BuiltValueEnumConst(wireName: r'appeal_opened')
  static const EmploymentCaseStatusDtoStateEnum appealOpened =
      _$employmentCaseStatusDtoStateEnum_appealOpened;

  static Serializer<EmploymentCaseStatusDtoStateEnum> get serializer =>
      _$employmentCaseStatusDtoStateEnumSerializer;

  const EmploymentCaseStatusDtoStateEnum._(String name) : super(name);

  static BuiltSet<EmploymentCaseStatusDtoStateEnum> get values =>
      _$employmentCaseStatusDtoStateEnumValues;
  static EmploymentCaseStatusDtoStateEnum valueOf(String name) =>
      _$employmentCaseStatusDtoStateEnumValueOf(name);
}
