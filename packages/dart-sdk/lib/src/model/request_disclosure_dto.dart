//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'request_disclosure_dto.g.dart';

/// RequestDisclosureDto
///
/// Properties:
/// * [reason]
/// * [recipient]
/// * [lawfulBasisCode] - Must be listed by the active counseling policy version
/// * [fields] - Exact case fields to release
/// * [recipientPrincipalId] - The recipient as a principal. Only a disclosure that names one can be seen by its recipient once approved.
/// * [urgency]
/// * [intentId] - Request intent
@BuiltValue()
abstract class RequestDisclosureDto
    implements Built<RequestDisclosureDto, RequestDisclosureDtoBuilder> {
  @BuiltValueField(wireName: r'reason')
  String? get reason;

  @BuiltValueField(wireName: r'recipient')
  String? get recipient;

  /// Must be listed by the active counseling policy version
  @BuiltValueField(wireName: r'lawful_basis_code')
  String? get lawfulBasisCode;

  /// Exact case fields to release
  @BuiltValueField(wireName: r'fields')
  BuiltList<String>? get fields;

  /// The recipient as a principal. Only a disclosure that names one can be seen by its recipient once approved.
  @BuiltValueField(wireName: r'recipient_principal_id')
  String? get recipientPrincipalId;

  @BuiltValueField(wireName: r'urgency')
  RequestDisclosureDtoUrgencyEnum? get urgency;
  // enum urgencyEnum {  EMERGENCY,  ROUTINE,  };

  /// Request intent
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  RequestDisclosureDto._();

  factory RequestDisclosureDto([void updates(RequestDisclosureDtoBuilder b)]) =
      _$RequestDisclosureDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RequestDisclosureDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RequestDisclosureDto> get serializer =>
      _$RequestDisclosureDtoSerializer();
}

class _$RequestDisclosureDtoSerializer
    implements PrimitiveSerializer<RequestDisclosureDto> {
  @override
  final Iterable<Type> types = const [
    RequestDisclosureDto,
    _$RequestDisclosureDto,
  ];

  @override
  final String wireName = r'RequestDisclosureDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RequestDisclosureDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.reason != null) {
      yield r'reason';
      yield serializers.serialize(
        object.reason,
        specifiedType: const FullType(String),
      );
    }
    if (object.recipient != null) {
      yield r'recipient';
      yield serializers.serialize(
        object.recipient,
        specifiedType: const FullType(String),
      );
    }
    if (object.lawfulBasisCode != null) {
      yield r'lawful_basis_code';
      yield serializers.serialize(
        object.lawfulBasisCode,
        specifiedType: const FullType(String),
      );
    }
    if (object.fields != null) {
      yield r'fields';
      yield serializers.serialize(
        object.fields,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
    if (object.recipientPrincipalId != null) {
      yield r'recipient_principal_id';
      yield serializers.serialize(
        object.recipientPrincipalId,
        specifiedType: const FullType(String),
      );
    }
    if (object.urgency != null) {
      yield r'urgency';
      yield serializers.serialize(
        object.urgency,
        specifiedType: const FullType(RequestDisclosureDtoUrgencyEnum),
      );
    }
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RequestDisclosureDto object, {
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
    required RequestDisclosureDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        case r'recipient':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recipient = valueDes;
          break;
        case r'lawful_basis_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.lawfulBasisCode = valueDes;
          break;
        case r'fields':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.fields.replace(valueDes);
          break;
        case r'recipient_principal_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recipientPrincipalId = valueDes;
          break;
        case r'urgency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RequestDisclosureDtoUrgencyEnum,
                    ),
                  )
                  as RequestDisclosureDtoUrgencyEnum;
          result.urgency = valueDes;
          break;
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
  RequestDisclosureDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RequestDisclosureDtoBuilder();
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

class RequestDisclosureDtoUrgencyEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'EMERGENCY')
  static const RequestDisclosureDtoUrgencyEnum EMERGENCY =
      _$requestDisclosureDtoUrgencyEnum_EMERGENCY;
  @BuiltValueEnumConst(wireName: r'ROUTINE')
  static const RequestDisclosureDtoUrgencyEnum ROUTINE =
      _$requestDisclosureDtoUrgencyEnum_ROUTINE;

  static Serializer<RequestDisclosureDtoUrgencyEnum> get serializer =>
      _$requestDisclosureDtoUrgencyEnumSerializer;

  const RequestDisclosureDtoUrgencyEnum._(String name) : super(name);

  static BuiltSet<RequestDisclosureDtoUrgencyEnum> get values =>
      _$requestDisclosureDtoUrgencyEnumValues;
  static RequestDisclosureDtoUrgencyEnum valueOf(String name) =>
      _$requestDisclosureDtoUrgencyEnumValueOf(name);
}
