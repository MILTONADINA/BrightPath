//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'recipient_link_response_dto.g.dart';

/// RecipientLinkResponseDto
///
/// Properties:
/// * [id]
/// * [learnerRef]
/// * [personRef]
/// * [purpose]
/// * [state]
/// * [effectiveFrom]
/// * [effectiveTo]
/// * [version]
@BuiltValue()
abstract class RecipientLinkResponseDto
    implements
        Built<RecipientLinkResponseDto, RecipientLinkResponseDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'learner_ref')
  String get learnerRef;

  @BuiltValueField(wireName: r'person_ref')
  String get personRef;

  @BuiltValueField(wireName: r'purpose')
  RecipientLinkResponseDtoPurposeEnum get purpose;
  // enum purposeEnum {  guardian_messaging,  payer_notices,  pickup_coordination,  emergency_contact,  };

  @BuiltValueField(wireName: r'state')
  String get state;

  @BuiltValueField(wireName: r'effective_from')
  DateTime get effectiveFrom;

  @BuiltValueField(wireName: r'effective_to')
  JsonObject? get effectiveTo;

  @BuiltValueField(wireName: r'version')
  num get version;

  RecipientLinkResponseDto._();

  factory RecipientLinkResponseDto([
    void updates(RecipientLinkResponseDtoBuilder b),
  ]) = _$RecipientLinkResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecipientLinkResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecipientLinkResponseDto> get serializer =>
      _$RecipientLinkResponseDtoSerializer();
}

class _$RecipientLinkResponseDtoSerializer
    implements PrimitiveSerializer<RecipientLinkResponseDto> {
  @override
  final Iterable<Type> types = const [
    RecipientLinkResponseDto,
    _$RecipientLinkResponseDto,
  ];

  @override
  final String wireName = r'RecipientLinkResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecipientLinkResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'learner_ref';
    yield serializers.serialize(
      object.learnerRef,
      specifiedType: const FullType(String),
    );
    yield r'person_ref';
    yield serializers.serialize(
      object.personRef,
      specifiedType: const FullType(String),
    );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(RecipientLinkResponseDtoPurposeEnum),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(String),
    );
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(DateTime),
    );
    if (object.effectiveTo != null) {
      yield r'effective_to';
      yield serializers.serialize(
        object.effectiveTo,
        specifiedType: const FullType(JsonObject),
      );
    }
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecipientLinkResponseDto object, {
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
    required RecipientLinkResponseDtoBuilder result,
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
        case r'learner_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.learnerRef = valueDes;
          break;
        case r'person_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.personRef = valueDes;
          break;
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecipientLinkResponseDtoPurposeEnum,
                    ),
                  )
                  as RecipientLinkResponseDtoPurposeEnum;
          result.purpose = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.state = valueDes;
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
        case r'effective_to':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(JsonObject),
                  )
                  as JsonObject;
          result.effectiveTo = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecipientLinkResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecipientLinkResponseDtoBuilder();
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

class RecipientLinkResponseDtoPurposeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'guardian_messaging')
  static const RecipientLinkResponseDtoPurposeEnum guardianMessaging =
      _$recipientLinkResponseDtoPurposeEnum_guardianMessaging;
  @BuiltValueEnumConst(wireName: r'payer_notices')
  static const RecipientLinkResponseDtoPurposeEnum payerNotices =
      _$recipientLinkResponseDtoPurposeEnum_payerNotices;
  @BuiltValueEnumConst(wireName: r'pickup_coordination')
  static const RecipientLinkResponseDtoPurposeEnum pickupCoordination =
      _$recipientLinkResponseDtoPurposeEnum_pickupCoordination;
  @BuiltValueEnumConst(wireName: r'emergency_contact')
  static const RecipientLinkResponseDtoPurposeEnum emergencyContact =
      _$recipientLinkResponseDtoPurposeEnum_emergencyContact;

  static Serializer<RecipientLinkResponseDtoPurposeEnum> get serializer =>
      _$recipientLinkResponseDtoPurposeEnumSerializer;

  const RecipientLinkResponseDtoPurposeEnum._(String name) : super(name);

  static BuiltSet<RecipientLinkResponseDtoPurposeEnum> get values =>
      _$recipientLinkResponseDtoPurposeEnumValues;
  static RecipientLinkResponseDtoPurposeEnum valueOf(String name) =>
      _$recipientLinkResponseDtoPurposeEnumValueOf(name);
}
