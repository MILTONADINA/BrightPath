//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'access_draft_dto.g.dart';

/// AccessDraftDto
///
/// Properties:
/// * [intentId]
/// * [target]
/// * [state]
/// * [studentId]
/// * [guardianUserId]
/// * [materialId]
/// * [policyId]
/// * [publicationVersion]
/// * [releaseProfileVersion]
/// * [projection]
/// * [content]
/// * [reason]
/// * [evidence]
/// * [provenance]
/// * [from]
/// * [until]
@BuiltValue()
abstract class AccessDraftDto
    implements Built<AccessDraftDto, AccessDraftDtoBuilder> {
  @BuiltValueField(wireName: r'intentId')
  String get intentId;

  @BuiltValueField(wireName: r'target')
  AccessDraftDtoTargetEnum get target;
  // enum targetEnum {  policy,  guardian,  accommodation,  };

  @BuiltValueField(wireName: r'state')
  AccessDraftDtoStateEnum get state;
  // enum stateEnum {  approved,  revoked,  };

  @BuiltValueField(wireName: r'studentId')
  String? get studentId;

  @BuiltValueField(wireName: r'guardianUserId')
  String? get guardianUserId;

  @BuiltValueField(wireName: r'materialId')
  String? get materialId;

  @BuiltValueField(wireName: r'policyId')
  String? get policyId;

  @BuiltValueField(wireName: r'publicationVersion')
  num? get publicationVersion;

  @BuiltValueField(wireName: r'releaseProfileVersion')
  String? get releaseProfileVersion;

  @BuiltValueField(wireName: r'projection')
  AccessDraftDtoProjectionEnum? get projection;
  // enum projectionEnum {  summary,  content,  };

  @BuiltValueField(wireName: r'content')
  String get content;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'evidence')
  String get evidence;

  @BuiltValueField(wireName: r'provenance')
  String get provenance;

  @BuiltValueField(wireName: r'from')
  DateTime get from;

  @BuiltValueField(wireName: r'until')
  DateTime get until;

  AccessDraftDto._();

  factory AccessDraftDto([void updates(AccessDraftDtoBuilder b)]) =
      _$AccessDraftDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AccessDraftDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AccessDraftDto> get serializer =>
      _$AccessDraftDtoSerializer();
}

class _$AccessDraftDtoSerializer
    implements PrimitiveSerializer<AccessDraftDto> {
  @override
  final Iterable<Type> types = const [AccessDraftDto, _$AccessDraftDto];

  @override
  final String wireName = r'AccessDraftDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AccessDraftDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intentId';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'target';
    yield serializers.serialize(
      object.target,
      specifiedType: const FullType(AccessDraftDtoTargetEnum),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(AccessDraftDtoStateEnum),
    );
    if (object.studentId != null) {
      yield r'studentId';
      yield serializers.serialize(
        object.studentId,
        specifiedType: const FullType(String),
      );
    }
    if (object.guardianUserId != null) {
      yield r'guardianUserId';
      yield serializers.serialize(
        object.guardianUserId,
        specifiedType: const FullType(String),
      );
    }
    if (object.materialId != null) {
      yield r'materialId';
      yield serializers.serialize(
        object.materialId,
        specifiedType: const FullType(String),
      );
    }
    if (object.policyId != null) {
      yield r'policyId';
      yield serializers.serialize(
        object.policyId,
        specifiedType: const FullType(String),
      );
    }
    if (object.publicationVersion != null) {
      yield r'publicationVersion';
      yield serializers.serialize(
        object.publicationVersion,
        specifiedType: const FullType(num),
      );
    }
    if (object.releaseProfileVersion != null) {
      yield r'releaseProfileVersion';
      yield serializers.serialize(
        object.releaseProfileVersion,
        specifiedType: const FullType(String),
      );
    }
    if (object.projection != null) {
      yield r'projection';
      yield serializers.serialize(
        object.projection,
        specifiedType: const FullType(AccessDraftDtoProjectionEnum),
      );
    }
    yield r'content';
    yield serializers.serialize(
      object.content,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'evidence';
    yield serializers.serialize(
      object.evidence,
      specifiedType: const FullType(String),
    );
    yield r'provenance';
    yield serializers.serialize(
      object.provenance,
      specifiedType: const FullType(String),
    );
    yield r'from';
    yield serializers.serialize(
      object.from,
      specifiedType: const FullType(DateTime),
    );
    yield r'until';
    yield serializers.serialize(
      object.until,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AccessDraftDto object, {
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
    required AccessDraftDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intentId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'target':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(AccessDraftDtoTargetEnum),
          ) as AccessDraftDtoTargetEnum;
          result.target = valueDes;
          break;
        case r'state':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(AccessDraftDtoStateEnum),
          ) as AccessDraftDtoStateEnum;
          result.state = valueDes;
          break;
        case r'studentId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.studentId = valueDes;
          break;
        case r'guardianUserId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.guardianUserId = valueDes;
          break;
        case r'materialId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.materialId = valueDes;
          break;
        case r'policyId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.policyId = valueDes;
          break;
        case r'publicationVersion':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.publicationVersion = valueDes;
          break;
        case r'releaseProfileVersion':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.releaseProfileVersion = valueDes;
          break;
        case r'projection':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(AccessDraftDtoProjectionEnum),
          ) as AccessDraftDtoProjectionEnum;
          result.projection = valueDes;
          break;
        case r'content':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.content = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        case r'evidence':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.evidence = valueDes;
          break;
        case r'provenance':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.provenance = valueDes;
          break;
        case r'from':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.from = valueDes;
          break;
        case r'until':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.until = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AccessDraftDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AccessDraftDtoBuilder();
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

class AccessDraftDtoTargetEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'policy')
  static const AccessDraftDtoTargetEnum policy =
      _$accessDraftDtoTargetEnum_policy;
  @BuiltValueEnumConst(wireName: r'guardian')
  static const AccessDraftDtoTargetEnum guardian =
      _$accessDraftDtoTargetEnum_guardian;
  @BuiltValueEnumConst(wireName: r'accommodation')
  static const AccessDraftDtoTargetEnum accommodation =
      _$accessDraftDtoTargetEnum_accommodation;

  static Serializer<AccessDraftDtoTargetEnum> get serializer =>
      _$accessDraftDtoTargetEnumSerializer;

  const AccessDraftDtoTargetEnum._(String name) : super(name);

  static BuiltSet<AccessDraftDtoTargetEnum> get values =>
      _$accessDraftDtoTargetEnumValues;
  static AccessDraftDtoTargetEnum valueOf(String name) =>
      _$accessDraftDtoTargetEnumValueOf(name);
}

class AccessDraftDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'approved')
  static const AccessDraftDtoStateEnum approved =
      _$accessDraftDtoStateEnum_approved;
  @BuiltValueEnumConst(wireName: r'revoked')
  static const AccessDraftDtoStateEnum revoked =
      _$accessDraftDtoStateEnum_revoked;

  static Serializer<AccessDraftDtoStateEnum> get serializer =>
      _$accessDraftDtoStateEnumSerializer;

  const AccessDraftDtoStateEnum._(String name) : super(name);

  static BuiltSet<AccessDraftDtoStateEnum> get values =>
      _$accessDraftDtoStateEnumValues;
  static AccessDraftDtoStateEnum valueOf(String name) =>
      _$accessDraftDtoStateEnumValueOf(name);
}

class AccessDraftDtoProjectionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'summary')
  static const AccessDraftDtoProjectionEnum summary =
      _$accessDraftDtoProjectionEnum_summary;
  @BuiltValueEnumConst(wireName: r'content')
  static const AccessDraftDtoProjectionEnum content =
      _$accessDraftDtoProjectionEnum_content;

  static Serializer<AccessDraftDtoProjectionEnum> get serializer =>
      _$accessDraftDtoProjectionEnumSerializer;

  const AccessDraftDtoProjectionEnum._(String name) : super(name);

  static BuiltSet<AccessDraftDtoProjectionEnum> get values =>
      _$accessDraftDtoProjectionEnumValues;
  static AccessDraftDtoProjectionEnum valueOf(String name) =>
      _$accessDraftDtoProjectionEnumValueOf(name);
}
