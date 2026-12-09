//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_ethics_approval_dto.g.dart';

/// RecordEthicsApprovalDto
///
/// Properties:
/// * [intentId] - Idempotency key
/// * [scope] - Subject classes the approval covers (no default scope)
/// * [siteIds] - Sites the approval covers
/// * [validFrom] - Approval start instant with offset or Z
/// * [validTo] - Approval end instant (open if omitted)
@BuiltValue()
abstract class RecordEthicsApprovalDto
    implements Built<RecordEthicsApprovalDto, RecordEthicsApprovalDtoBuilder> {
  /// Idempotency key
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Subject classes the approval covers (no default scope)
  @BuiltValueField(wireName: r'scope')
  BuiltList<RecordEthicsApprovalDtoScopeEnum> get scope;
  // enum scopeEnum {  people,  animals,  sensitive_data,  hazardous_work,  external_site,  };

  /// Sites the approval covers
  @BuiltValueField(wireName: r'site_ids')
  BuiltList<String>? get siteIds;

  /// Approval start instant with offset or Z
  @BuiltValueField(wireName: r'valid_from')
  String get validFrom;

  /// Approval end instant (open if omitted)
  @BuiltValueField(wireName: r'valid_to')
  String? get validTo;

  RecordEthicsApprovalDto._();

  factory RecordEthicsApprovalDto([
    void updates(RecordEthicsApprovalDtoBuilder b),
  ]) = _$RecordEthicsApprovalDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordEthicsApprovalDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordEthicsApprovalDto> get serializer =>
      _$RecordEthicsApprovalDtoSerializer();
}

class _$RecordEthicsApprovalDtoSerializer
    implements PrimitiveSerializer<RecordEthicsApprovalDto> {
  @override
  final Iterable<Type> types = const [
    RecordEthicsApprovalDto,
    _$RecordEthicsApprovalDto,
  ];

  @override
  final String wireName = r'RecordEthicsApprovalDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordEthicsApprovalDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'scope';
    yield serializers.serialize(
      object.scope,
      specifiedType: const FullType(BuiltList, [
        FullType(RecordEthicsApprovalDtoScopeEnum),
      ]),
    );
    if (object.siteIds != null) {
      yield r'site_ids';
      yield serializers.serialize(
        object.siteIds,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
    yield r'valid_from';
    yield serializers.serialize(
      object.validFrom,
      specifiedType: const FullType(String),
    );
    if (object.validTo != null) {
      yield r'valid_to';
      yield serializers.serialize(
        object.validTo,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordEthicsApprovalDto object, {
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
    required RecordEthicsApprovalDtoBuilder result,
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
        case r'scope':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(RecordEthicsApprovalDtoScopeEnum),
                    ]),
                  )
                  as BuiltList<RecordEthicsApprovalDtoScopeEnum>;
          result.scope.replace(valueDes);
          break;
        case r'site_ids':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.siteIds.replace(valueDes);
          break;
        case r'valid_from':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.validFrom = valueDes;
          break;
        case r'valid_to':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.validTo = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordEthicsApprovalDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordEthicsApprovalDtoBuilder();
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

class RecordEthicsApprovalDtoScopeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'people')
  static const RecordEthicsApprovalDtoScopeEnum people =
      _$recordEthicsApprovalDtoScopeEnum_people;
  @BuiltValueEnumConst(wireName: r'animals')
  static const RecordEthicsApprovalDtoScopeEnum animals =
      _$recordEthicsApprovalDtoScopeEnum_animals;
  @BuiltValueEnumConst(wireName: r'sensitive_data')
  static const RecordEthicsApprovalDtoScopeEnum sensitiveData =
      _$recordEthicsApprovalDtoScopeEnum_sensitiveData;
  @BuiltValueEnumConst(wireName: r'hazardous_work')
  static const RecordEthicsApprovalDtoScopeEnum hazardousWork =
      _$recordEthicsApprovalDtoScopeEnum_hazardousWork;
  @BuiltValueEnumConst(wireName: r'external_site')
  static const RecordEthicsApprovalDtoScopeEnum externalSite =
      _$recordEthicsApprovalDtoScopeEnum_externalSite;

  static Serializer<RecordEthicsApprovalDtoScopeEnum> get serializer =>
      _$recordEthicsApprovalDtoScopeEnumSerializer;

  const RecordEthicsApprovalDtoScopeEnum._(String name) : super(name);

  static BuiltSet<RecordEthicsApprovalDtoScopeEnum> get values =>
      _$recordEthicsApprovalDtoScopeEnumValues;
  static RecordEthicsApprovalDtoScopeEnum valueOf(String name) =>
      _$recordEthicsApprovalDtoScopeEnumValueOf(name);
}
