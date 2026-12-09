//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'audit_verification_view.g.dart';

/// AuditVerificationView
///
/// Properties:
/// * [status]
/// * [factCount] - VERIFIED only: facts covered
/// * [headHash] - VERIFIED only: chain head hash
/// * [breakClass] - BROKEN only: class of the first break
/// * [sequence] - BROKEN only: sequence of the first break, when known
/// * [index] - BROKEN only: position in the manifest, when known
@BuiltValue()
abstract class AuditVerificationView
    implements Built<AuditVerificationView, AuditVerificationViewBuilder> {
  @BuiltValueField(wireName: r'status')
  AuditVerificationViewStatusEnum get status;
  // enum statusEnum {  VERIFIED,  BROKEN,  };

  /// VERIFIED only: facts covered
  @BuiltValueField(wireName: r'fact_count')
  int? get factCount;

  /// VERIFIED only: chain head hash
  @BuiltValueField(wireName: r'head_hash')
  String? get headHash;

  /// BROKEN only: class of the first break
  @BuiltValueField(wireName: r'break_class')
  AuditVerificationViewBreakClassEnum? get breakClass;
  // enum breakClassEnum {  MUTATION,  INSERTION,  DELETION,  REORDER,  TRUNCATION_TAIL,  TRUNCATION_HEAD,  ROLLBACK,  CHECKPOINT_INVALID,  MANIFEST_MISMATCH,  };

  /// BROKEN only: sequence of the first break, when known
  @BuiltValueField(wireName: r'sequence')
  int? get sequence;

  /// BROKEN only: position in the manifest, when known
  @BuiltValueField(wireName: r'index')
  int? get index;

  AuditVerificationView._();

  factory AuditVerificationView([
    void updates(AuditVerificationViewBuilder b),
  ]) = _$AuditVerificationView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AuditVerificationViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AuditVerificationView> get serializer =>
      _$AuditVerificationViewSerializer();
}

class _$AuditVerificationViewSerializer
    implements PrimitiveSerializer<AuditVerificationView> {
  @override
  final Iterable<Type> types = const [
    AuditVerificationView,
    _$AuditVerificationView,
  ];

  @override
  final String wireName = r'AuditVerificationView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AuditVerificationView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(AuditVerificationViewStatusEnum),
    );
    if (object.factCount != null) {
      yield r'fact_count';
      yield serializers.serialize(
        object.factCount,
        specifiedType: const FullType(int),
      );
    }
    if (object.headHash != null) {
      yield r'head_hash';
      yield serializers.serialize(
        object.headHash,
        specifiedType: const FullType(String),
      );
    }
    if (object.breakClass != null) {
      yield r'break_class';
      yield serializers.serialize(
        object.breakClass,
        specifiedType: const FullType(AuditVerificationViewBreakClassEnum),
      );
    }
    if (object.sequence != null) {
      yield r'sequence';
      yield serializers.serialize(
        object.sequence,
        specifiedType: const FullType.nullable(int),
      );
    }
    if (object.index != null) {
      yield r'index';
      yield serializers.serialize(
        object.index,
        specifiedType: const FullType.nullable(int),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    AuditVerificationView object, {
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
    required AuditVerificationViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AuditVerificationViewStatusEnum,
                    ),
                  )
                  as AuditVerificationViewStatusEnum;
          result.status = valueDes;
          break;
        case r'fact_count':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.factCount = valueDes;
          break;
        case r'head_hash':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.headHash = valueDes;
          break;
        case r'break_class':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AuditVerificationViewBreakClassEnum,
                    ),
                  )
                  as AuditVerificationViewBreakClassEnum;
          result.breakClass = valueDes;
          break;
        case r'sequence':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(int),
                  )
                  as int?;
          if (valueDes == null) continue;
          result.sequence = valueDes;
          break;
        case r'index':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(int),
                  )
                  as int?;
          if (valueDes == null) continue;
          result.index = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AuditVerificationView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AuditVerificationViewBuilder();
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

class AuditVerificationViewStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'VERIFIED')
  static const AuditVerificationViewStatusEnum VERIFIED =
      _$auditVerificationViewStatusEnum_VERIFIED;
  @BuiltValueEnumConst(wireName: r'BROKEN')
  static const AuditVerificationViewStatusEnum BROKEN =
      _$auditVerificationViewStatusEnum_BROKEN;

  static Serializer<AuditVerificationViewStatusEnum> get serializer =>
      _$auditVerificationViewStatusEnumSerializer;

  const AuditVerificationViewStatusEnum._(String name) : super(name);

  static BuiltSet<AuditVerificationViewStatusEnum> get values =>
      _$auditVerificationViewStatusEnumValues;
  static AuditVerificationViewStatusEnum valueOf(String name) =>
      _$auditVerificationViewStatusEnumValueOf(name);
}

class AuditVerificationViewBreakClassEnum extends EnumClass {
  /// BROKEN only: class of the first break
  @BuiltValueEnumConst(wireName: r'MUTATION')
  static const AuditVerificationViewBreakClassEnum MUTATION =
      _$auditVerificationViewBreakClassEnum_MUTATION;

  /// BROKEN only: class of the first break
  @BuiltValueEnumConst(wireName: r'INSERTION')
  static const AuditVerificationViewBreakClassEnum INSERTION =
      _$auditVerificationViewBreakClassEnum_INSERTION;

  /// BROKEN only: class of the first break
  @BuiltValueEnumConst(wireName: r'DELETION')
  static const AuditVerificationViewBreakClassEnum DELETION =
      _$auditVerificationViewBreakClassEnum_DELETION;

  /// BROKEN only: class of the first break
  @BuiltValueEnumConst(wireName: r'REORDER')
  static const AuditVerificationViewBreakClassEnum REORDER =
      _$auditVerificationViewBreakClassEnum_REORDER;

  /// BROKEN only: class of the first break
  @BuiltValueEnumConst(wireName: r'TRUNCATION_TAIL')
  static const AuditVerificationViewBreakClassEnum TRUNCATION_TAIL =
      _$auditVerificationViewBreakClassEnum_TRUNCATION_TAIL;

  /// BROKEN only: class of the first break
  @BuiltValueEnumConst(wireName: r'TRUNCATION_HEAD')
  static const AuditVerificationViewBreakClassEnum TRUNCATION_HEAD =
      _$auditVerificationViewBreakClassEnum_TRUNCATION_HEAD;

  /// BROKEN only: class of the first break
  @BuiltValueEnumConst(wireName: r'ROLLBACK')
  static const AuditVerificationViewBreakClassEnum ROLLBACK =
      _$auditVerificationViewBreakClassEnum_ROLLBACK;

  /// BROKEN only: class of the first break
  @BuiltValueEnumConst(wireName: r'CHECKPOINT_INVALID')
  static const AuditVerificationViewBreakClassEnum CHECKPOINT_INVALID =
      _$auditVerificationViewBreakClassEnum_CHECKPOINT_INVALID;

  /// BROKEN only: class of the first break
  @BuiltValueEnumConst(wireName: r'MANIFEST_MISMATCH')
  static const AuditVerificationViewBreakClassEnum MANIFEST_MISMATCH =
      _$auditVerificationViewBreakClassEnum_MANIFEST_MISMATCH;

  static Serializer<AuditVerificationViewBreakClassEnum> get serializer =>
      _$auditVerificationViewBreakClassEnumSerializer;

  const AuditVerificationViewBreakClassEnum._(String name) : super(name);

  static BuiltSet<AuditVerificationViewBreakClassEnum> get values =>
      _$auditVerificationViewBreakClassEnumValues;
  static AuditVerificationViewBreakClassEnum valueOf(String name) =>
      _$auditVerificationViewBreakClassEnumValueOf(name);
}
