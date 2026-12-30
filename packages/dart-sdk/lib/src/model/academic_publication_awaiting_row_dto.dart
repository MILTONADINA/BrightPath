//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'academic_publication_awaiting_row_dto.g.dart';

/// AcademicPublicationAwaitingRowDto
///
/// Properties:
/// * [id]
/// * [assessmentId]
/// * [learnerId]
/// * [version]
/// * [state]
/// * [value]
/// * [valueStatus]
/// * [maxValue]
@BuiltValue()
abstract class AcademicPublicationAwaitingRowDto
    implements
        Built<AcademicPublicationAwaitingRowDto,
            AcademicPublicationAwaitingRowDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'assessment_id')
  String get assessmentId;

  @BuiltValueField(wireName: r'learner_id')
  String get learnerId;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'state')
  AcademicPublicationAwaitingRowDtoStateEnum get state;
  // enum stateEnum {  APPROVED,  };

  @BuiltValueField(wireName: r'value')
  String? get value;

  @BuiltValueField(wireName: r'value_status')
  AcademicPublicationAwaitingRowDtoValueStatusEnum get valueStatus;
  // enum valueStatusEnum {  NOT_ENTERED,  ENTERED,  };

  @BuiltValueField(wireName: r'max_value')
  String get maxValue;

  AcademicPublicationAwaitingRowDto._();

  factory AcademicPublicationAwaitingRowDto(
          [void updates(AcademicPublicationAwaitingRowDtoBuilder b)]) =
      _$AcademicPublicationAwaitingRowDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AcademicPublicationAwaitingRowDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AcademicPublicationAwaitingRowDto> get serializer =>
      _$AcademicPublicationAwaitingRowDtoSerializer();
}

class _$AcademicPublicationAwaitingRowDtoSerializer
    implements PrimitiveSerializer<AcademicPublicationAwaitingRowDto> {
  @override
  final Iterable<Type> types = const [
    AcademicPublicationAwaitingRowDto,
    _$AcademicPublicationAwaitingRowDto
  ];

  @override
  final String wireName = r'AcademicPublicationAwaitingRowDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AcademicPublicationAwaitingRowDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'assessment_id';
    yield serializers.serialize(
      object.assessmentId,
      specifiedType: const FullType(String),
    );
    yield r'learner_id';
    yield serializers.serialize(
      object.learnerId,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(AcademicPublicationAwaitingRowDtoStateEnum),
    );
    yield r'value';
    yield object.value == null
        ? null
        : serializers.serialize(
            object.value,
            specifiedType: const FullType.nullable(String),
          );
    yield r'value_status';
    yield serializers.serialize(
      object.valueStatus,
      specifiedType:
          const FullType(AcademicPublicationAwaitingRowDtoValueStatusEnum),
    );
    yield r'max_value';
    yield serializers.serialize(
      object.maxValue,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AcademicPublicationAwaitingRowDto object, {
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
    required AcademicPublicationAwaitingRowDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'assessment_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.assessmentId = valueDes;
          break;
        case r'learner_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.learnerId = valueDes;
          break;
        case r'version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.version = valueDes;
          break;
        case r'state':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(AcademicPublicationAwaitingRowDtoStateEnum),
          ) as AcademicPublicationAwaitingRowDtoStateEnum;
          result.state = valueDes;
          break;
        case r'value':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.value = valueDes;
          break;
        case r'value_status':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                AcademicPublicationAwaitingRowDtoValueStatusEnum),
          ) as AcademicPublicationAwaitingRowDtoValueStatusEnum;
          result.valueStatus = valueDes;
          break;
        case r'max_value':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.maxValue = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AcademicPublicationAwaitingRowDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AcademicPublicationAwaitingRowDtoBuilder();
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

class AcademicPublicationAwaitingRowDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'APPROVED')
  static const AcademicPublicationAwaitingRowDtoStateEnum APPROVED =
      _$academicPublicationAwaitingRowDtoStateEnum_APPROVED;

  static Serializer<AcademicPublicationAwaitingRowDtoStateEnum>
      get serializer => _$academicPublicationAwaitingRowDtoStateEnumSerializer;

  const AcademicPublicationAwaitingRowDtoStateEnum._(String name) : super(name);

  static BuiltSet<AcademicPublicationAwaitingRowDtoStateEnum> get values =>
      _$academicPublicationAwaitingRowDtoStateEnumValues;
  static AcademicPublicationAwaitingRowDtoStateEnum valueOf(String name) =>
      _$academicPublicationAwaitingRowDtoStateEnumValueOf(name);
}

class AcademicPublicationAwaitingRowDtoValueStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'NOT_ENTERED')
  static const AcademicPublicationAwaitingRowDtoValueStatusEnum NOT_ENTERED =
      _$academicPublicationAwaitingRowDtoValueStatusEnum_NOT_ENTERED;
  @BuiltValueEnumConst(wireName: r'ENTERED')
  static const AcademicPublicationAwaitingRowDtoValueStatusEnum ENTERED =
      _$academicPublicationAwaitingRowDtoValueStatusEnum_ENTERED;

  static Serializer<AcademicPublicationAwaitingRowDtoValueStatusEnum>
      get serializer =>
          _$academicPublicationAwaitingRowDtoValueStatusEnumSerializer;

  const AcademicPublicationAwaitingRowDtoValueStatusEnum._(String name)
      : super(name);

  static BuiltSet<AcademicPublicationAwaitingRowDtoValueStatusEnum>
      get values => _$academicPublicationAwaitingRowDtoValueStatusEnumValues;
  static AcademicPublicationAwaitingRowDtoValueStatusEnum valueOf(
          String name) =>
      _$academicPublicationAwaitingRowDtoValueStatusEnumValueOf(name);
}
