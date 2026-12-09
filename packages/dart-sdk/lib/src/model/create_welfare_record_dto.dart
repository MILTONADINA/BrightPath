//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_welfare_record_dto.g.dart';

/// CreateWelfareRecordDto
///
/// Properties:
/// * [studentId] - Student UUID
/// * [category] - Concern category
/// * [severity] - Concern severity
/// * [description] - Situation details.
/// * [reportedBy] - Free-text label of who reported the concern.
@BuiltValue()
abstract class CreateWelfareRecordDto
    implements Built<CreateWelfareRecordDto, CreateWelfareRecordDtoBuilder> {
  /// Student UUID
  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  /// Concern category
  @BuiltValueField(wireName: r'category')
  CreateWelfareRecordDtoCategoryEnum get category;
  // enum categoryEnum {  mental_health,  family,  financial,  social,  health,  other,  };

  /// Concern severity
  @BuiltValueField(wireName: r'severity')
  CreateWelfareRecordDtoSeverityEnum get severity;
  // enum severityEnum {  low,  medium,  high,  critical,  };

  /// Situation details.
  @BuiltValueField(wireName: r'description')
  String? get description;

  /// Free-text label of who reported the concern.
  @BuiltValueField(wireName: r'reported_by')
  String? get reportedBy;

  CreateWelfareRecordDto._();

  factory CreateWelfareRecordDto([
    void updates(CreateWelfareRecordDtoBuilder b),
  ]) = _$CreateWelfareRecordDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateWelfareRecordDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateWelfareRecordDto> get serializer =>
      _$CreateWelfareRecordDtoSerializer();
}

class _$CreateWelfareRecordDtoSerializer
    implements PrimitiveSerializer<CreateWelfareRecordDto> {
  @override
  final Iterable<Type> types = const [
    CreateWelfareRecordDto,
    _$CreateWelfareRecordDto,
  ];

  @override
  final String wireName = r'CreateWelfareRecordDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateWelfareRecordDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'category';
    yield serializers.serialize(
      object.category,
      specifiedType: const FullType(CreateWelfareRecordDtoCategoryEnum),
    );
    yield r'severity';
    yield serializers.serialize(
      object.severity,
      specifiedType: const FullType(CreateWelfareRecordDtoSeverityEnum),
    );
    if (object.description != null) {
      yield r'description';
      yield serializers.serialize(
        object.description,
        specifiedType: const FullType(String),
      );
    }
    if (object.reportedBy != null) {
      yield r'reported_by';
      yield serializers.serialize(
        object.reportedBy,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateWelfareRecordDto object, {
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
    required CreateWelfareRecordDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'student_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'category':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CreateWelfareRecordDtoCategoryEnum,
                    ),
                  )
                  as CreateWelfareRecordDtoCategoryEnum;
          result.category = valueDes;
          break;
        case r'severity':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CreateWelfareRecordDtoSeverityEnum,
                    ),
                  )
                  as CreateWelfareRecordDtoSeverityEnum;
          result.severity = valueDes;
          break;
        case r'description':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.description = valueDes;
          break;
        case r'reported_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reportedBy = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateWelfareRecordDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateWelfareRecordDtoBuilder();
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

class CreateWelfareRecordDtoCategoryEnum extends EnumClass {
  /// Concern category
  @BuiltValueEnumConst(wireName: r'mental_health')
  static const CreateWelfareRecordDtoCategoryEnum mentalHealth =
      _$createWelfareRecordDtoCategoryEnum_mentalHealth;

  /// Concern category
  @BuiltValueEnumConst(wireName: r'family')
  static const CreateWelfareRecordDtoCategoryEnum family =
      _$createWelfareRecordDtoCategoryEnum_family;

  /// Concern category
  @BuiltValueEnumConst(wireName: r'financial')
  static const CreateWelfareRecordDtoCategoryEnum financial =
      _$createWelfareRecordDtoCategoryEnum_financial;

  /// Concern category
  @BuiltValueEnumConst(wireName: r'social')
  static const CreateWelfareRecordDtoCategoryEnum social =
      _$createWelfareRecordDtoCategoryEnum_social;

  /// Concern category
  @BuiltValueEnumConst(wireName: r'health')
  static const CreateWelfareRecordDtoCategoryEnum health =
      _$createWelfareRecordDtoCategoryEnum_health;

  /// Concern category
  @BuiltValueEnumConst(wireName: r'other')
  static const CreateWelfareRecordDtoCategoryEnum other =
      _$createWelfareRecordDtoCategoryEnum_other;

  static Serializer<CreateWelfareRecordDtoCategoryEnum> get serializer =>
      _$createWelfareRecordDtoCategoryEnumSerializer;

  const CreateWelfareRecordDtoCategoryEnum._(String name) : super(name);

  static BuiltSet<CreateWelfareRecordDtoCategoryEnum> get values =>
      _$createWelfareRecordDtoCategoryEnumValues;
  static CreateWelfareRecordDtoCategoryEnum valueOf(String name) =>
      _$createWelfareRecordDtoCategoryEnumValueOf(name);
}

class CreateWelfareRecordDtoSeverityEnum extends EnumClass {
  /// Concern severity
  @BuiltValueEnumConst(wireName: r'low')
  static const CreateWelfareRecordDtoSeverityEnum low =
      _$createWelfareRecordDtoSeverityEnum_low;

  /// Concern severity
  @BuiltValueEnumConst(wireName: r'medium')
  static const CreateWelfareRecordDtoSeverityEnum medium =
      _$createWelfareRecordDtoSeverityEnum_medium;

  /// Concern severity
  @BuiltValueEnumConst(wireName: r'high')
  static const CreateWelfareRecordDtoSeverityEnum high =
      _$createWelfareRecordDtoSeverityEnum_high;

  /// Concern severity
  @BuiltValueEnumConst(wireName: r'critical')
  static const CreateWelfareRecordDtoSeverityEnum critical =
      _$createWelfareRecordDtoSeverityEnum_critical;

  static Serializer<CreateWelfareRecordDtoSeverityEnum> get serializer =>
      _$createWelfareRecordDtoSeverityEnumSerializer;

  const CreateWelfareRecordDtoSeverityEnum._(String name) : super(name);

  static BuiltSet<CreateWelfareRecordDtoSeverityEnum> get values =>
      _$createWelfareRecordDtoSeverityEnumValues;
  static CreateWelfareRecordDtoSeverityEnum valueOf(String name) =>
      _$createWelfareRecordDtoSeverityEnumValueOf(name);
}
