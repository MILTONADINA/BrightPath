//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_protective_measure_dto.g.dart';

/// CreateProtectiveMeasureDto
///
/// Properties:
/// * [intentId] - Client-generated intent id; a replay with it yields one measure
/// * [action] - Least-restrictive approved protective action
/// * [reasonCode] - Closed reason code (lowercase, underscores)
/// * [reviewBy] - Independent review-by instant; after creation, no later than expiry
/// * [expiresAt] - Expiry instant of the measure
@BuiltValue()
abstract class CreateProtectiveMeasureDto
    implements
        Built<CreateProtectiveMeasureDto, CreateProtectiveMeasureDtoBuilder> {
  /// Client-generated intent id; a replay with it yields one measure
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Least-restrictive approved protective action
  @BuiltValueField(wireName: r'action')
  CreateProtectiveMeasureDtoActionEnum get action;
  // enum actionEnum {  monitoring,  supervised_contact,  temporary_seat_change,  temporary_separation,  };

  /// Closed reason code (lowercase, underscores)
  @BuiltValueField(wireName: r'reason_code')
  String get reasonCode;

  /// Independent review-by instant; after creation, no later than expiry
  @BuiltValueField(wireName: r'review_by')
  DateTime get reviewBy;

  /// Expiry instant of the measure
  @BuiltValueField(wireName: r'expires_at')
  DateTime get expiresAt;

  CreateProtectiveMeasureDto._();

  factory CreateProtectiveMeasureDto([
    void updates(CreateProtectiveMeasureDtoBuilder b),
  ]) = _$CreateProtectiveMeasureDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateProtectiveMeasureDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateProtectiveMeasureDto> get serializer =>
      _$CreateProtectiveMeasureDtoSerializer();
}

class _$CreateProtectiveMeasureDtoSerializer
    implements PrimitiveSerializer<CreateProtectiveMeasureDto> {
  @override
  final Iterable<Type> types = const [
    CreateProtectiveMeasureDto,
    _$CreateProtectiveMeasureDto,
  ];

  @override
  final String wireName = r'CreateProtectiveMeasureDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateProtectiveMeasureDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'action';
    yield serializers.serialize(
      object.action,
      specifiedType: const FullType(CreateProtectiveMeasureDtoActionEnum),
    );
    yield r'reason_code';
    yield serializers.serialize(
      object.reasonCode,
      specifiedType: const FullType(String),
    );
    yield r'review_by';
    yield serializers.serialize(
      object.reviewBy,
      specifiedType: const FullType(DateTime),
    );
    yield r'expires_at';
    yield serializers.serialize(
      object.expiresAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateProtectiveMeasureDto object, {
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
    required CreateProtectiveMeasureDtoBuilder result,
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
        case r'action':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CreateProtectiveMeasureDtoActionEnum,
                    ),
                  )
                  as CreateProtectiveMeasureDtoActionEnum;
          result.action = valueDes;
          break;
        case r'reason_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reasonCode = valueDes;
          break;
        case r'review_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.reviewBy = valueDes;
          break;
        case r'expires_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.expiresAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateProtectiveMeasureDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateProtectiveMeasureDtoBuilder();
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

class CreateProtectiveMeasureDtoActionEnum extends EnumClass {
  /// Least-restrictive approved protective action
  @BuiltValueEnumConst(wireName: r'monitoring')
  static const CreateProtectiveMeasureDtoActionEnum monitoring =
      _$createProtectiveMeasureDtoActionEnum_monitoring;

  /// Least-restrictive approved protective action
  @BuiltValueEnumConst(wireName: r'supervised_contact')
  static const CreateProtectiveMeasureDtoActionEnum supervisedContact =
      _$createProtectiveMeasureDtoActionEnum_supervisedContact;

  /// Least-restrictive approved protective action
  @BuiltValueEnumConst(wireName: r'temporary_seat_change')
  static const CreateProtectiveMeasureDtoActionEnum temporarySeatChange =
      _$createProtectiveMeasureDtoActionEnum_temporarySeatChange;

  /// Least-restrictive approved protective action
  @BuiltValueEnumConst(wireName: r'temporary_separation')
  static const CreateProtectiveMeasureDtoActionEnum temporarySeparation =
      _$createProtectiveMeasureDtoActionEnum_temporarySeparation;

  static Serializer<CreateProtectiveMeasureDtoActionEnum> get serializer =>
      _$createProtectiveMeasureDtoActionEnumSerializer;

  const CreateProtectiveMeasureDtoActionEnum._(String name) : super(name);

  static BuiltSet<CreateProtectiveMeasureDtoActionEnum> get values =>
      _$createProtectiveMeasureDtoActionEnumValues;
  static CreateProtectiveMeasureDtoActionEnum valueOf(String name) =>
      _$createProtectiveMeasureDtoActionEnumValueOf(name);
}
