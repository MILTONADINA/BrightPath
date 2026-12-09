//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/payroll_grant_dto.dart';
import 'package:brightpath_api/src/model/payroll_member_dto.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'payroll_run_create_dto.g.dart';

/// PayrollRunCreateDto
///
/// Properties:
/// * [organizationId]
/// * [countryCode]
/// * [currency]
/// * [periodStart]
/// * [periodEnd]
/// * [ruleSets] - Candidate employer-country rule sets. The resolver refuses unapproved, expired, incomplete or unprovenanced sets.
/// * [members]
/// * [grants]
@BuiltValue()
abstract class PayrollRunCreateDto
    implements Built<PayrollRunCreateDto, PayrollRunCreateDtoBuilder> {
  @BuiltValueField(wireName: r'organizationId')
  String get organizationId;

  @BuiltValueField(wireName: r'countryCode')
  String get countryCode;

  @BuiltValueField(wireName: r'currency')
  String get currency;

  @BuiltValueField(wireName: r'periodStart')
  String get periodStart;

  @BuiltValueField(wireName: r'periodEnd')
  String get periodEnd;

  /// Candidate employer-country rule sets. The resolver refuses unapproved, expired, incomplete or unprovenanced sets.
  @BuiltValueField(wireName: r'ruleSets')
  BuiltList<JsonObject> get ruleSets;

  @BuiltValueField(wireName: r'members')
  BuiltList<PayrollMemberDto> get members;

  @BuiltValueField(wireName: r'grants')
  BuiltList<PayrollGrantDto> get grants;

  PayrollRunCreateDto._();

  factory PayrollRunCreateDto([void updates(PayrollRunCreateDtoBuilder b)]) =
      _$PayrollRunCreateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PayrollRunCreateDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PayrollRunCreateDto> get serializer =>
      _$PayrollRunCreateDtoSerializer();
}

class _$PayrollRunCreateDtoSerializer
    implements PrimitiveSerializer<PayrollRunCreateDto> {
  @override
  final Iterable<Type> types = const [
    PayrollRunCreateDto,
    _$PayrollRunCreateDto,
  ];

  @override
  final String wireName = r'PayrollRunCreateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PayrollRunCreateDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organizationId';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'countryCode';
    yield serializers.serialize(
      object.countryCode,
      specifiedType: const FullType(String),
    );
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(String),
    );
    yield r'periodStart';
    yield serializers.serialize(
      object.periodStart,
      specifiedType: const FullType(String),
    );
    yield r'periodEnd';
    yield serializers.serialize(
      object.periodEnd,
      specifiedType: const FullType(String),
    );
    yield r'ruleSets';
    yield serializers.serialize(
      object.ruleSets,
      specifiedType: const FullType(BuiltList, [FullType(JsonObject)]),
    );
    yield r'members';
    yield serializers.serialize(
      object.members,
      specifiedType: const FullType(BuiltList, [FullType(PayrollMemberDto)]),
    );
    yield r'grants';
    yield serializers.serialize(
      object.grants,
      specifiedType: const FullType(BuiltList, [FullType(PayrollGrantDto)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PayrollRunCreateDto object, {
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
    required PayrollRunCreateDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organizationId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'countryCode':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.countryCode = valueDes;
          break;
        case r'currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.currency = valueDes;
          break;
        case r'periodStart':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.periodStart = valueDes;
          break;
        case r'periodEnd':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.periodEnd = valueDes;
          break;
        case r'ruleSets':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(JsonObject),
                    ]),
                  )
                  as BuiltList<JsonObject>;
          result.ruleSets.replace(valueDes);
          break;
        case r'members':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(PayrollMemberDto),
                    ]),
                  )
                  as BuiltList<PayrollMemberDto>;
          result.members.replace(valueDes);
          break;
        case r'grants':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(PayrollGrantDto),
                    ]),
                  )
                  as BuiltList<PayrollGrantDto>;
          result.grants.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PayrollRunCreateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PayrollRunCreateDtoBuilder();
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
