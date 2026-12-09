//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'conduct_protective_measure_record_view.g.dart';

/// ConductProtectiveMeasureRecordView
///
/// Properties:
/// * [id]
/// * [action]
/// * [safetyAuthorityId]
/// * [createdAt]
/// * [reviewBy]
/// * [expiresAt]
/// * [status]
/// * [replayed]
@BuiltValue()
abstract class ConductProtectiveMeasureRecordView
    implements
        Built<
          ConductProtectiveMeasureRecordView,
          ConductProtectiveMeasureRecordViewBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'action')
  String get action;

  @BuiltValueField(wireName: r'safety_authority_id')
  String get safetyAuthorityId;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'review_by')
  DateTime get reviewBy;

  @BuiltValueField(wireName: r'expires_at')
  DateTime get expiresAt;

  @BuiltValueField(wireName: r'status')
  ConductProtectiveMeasureRecordViewStatusEnum get status;
  // enum statusEnum {  active,  review_overdue,  expired,  };

  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  ConductProtectiveMeasureRecordView._();

  factory ConductProtectiveMeasureRecordView([
    void updates(ConductProtectiveMeasureRecordViewBuilder b),
  ]) = _$ConductProtectiveMeasureRecordView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ConductProtectiveMeasureRecordViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ConductProtectiveMeasureRecordView> get serializer =>
      _$ConductProtectiveMeasureRecordViewSerializer();
}

class _$ConductProtectiveMeasureRecordViewSerializer
    implements PrimitiveSerializer<ConductProtectiveMeasureRecordView> {
  @override
  final Iterable<Type> types = const [
    ConductProtectiveMeasureRecordView,
    _$ConductProtectiveMeasureRecordView,
  ];

  @override
  final String wireName = r'ConductProtectiveMeasureRecordView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ConductProtectiveMeasureRecordView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'action';
    yield serializers.serialize(
      object.action,
      specifiedType: const FullType(String),
    );
    yield r'safety_authority_id';
    yield serializers.serialize(
      object.safetyAuthorityId,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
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
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(
        ConductProtectiveMeasureRecordViewStatusEnum,
      ),
    );
    yield r'replayed';
    yield serializers.serialize(
      object.replayed,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ConductProtectiveMeasureRecordView object, {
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
    required ConductProtectiveMeasureRecordViewBuilder result,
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
        case r'action':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.action = valueDes;
          break;
        case r'safety_authority_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.safetyAuthorityId = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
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
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ConductProtectiveMeasureRecordViewStatusEnum,
                    ),
                  )
                  as ConductProtectiveMeasureRecordViewStatusEnum;
          result.status = valueDes;
          break;
        case r'replayed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.replayed = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ConductProtectiveMeasureRecordView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ConductProtectiveMeasureRecordViewBuilder();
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

class ConductProtectiveMeasureRecordViewStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'active')
  static const ConductProtectiveMeasureRecordViewStatusEnum active =
      _$conductProtectiveMeasureRecordViewStatusEnum_active;
  @BuiltValueEnumConst(wireName: r'review_overdue')
  static const ConductProtectiveMeasureRecordViewStatusEnum reviewOverdue =
      _$conductProtectiveMeasureRecordViewStatusEnum_reviewOverdue;
  @BuiltValueEnumConst(wireName: r'expired')
  static const ConductProtectiveMeasureRecordViewStatusEnum expired =
      _$conductProtectiveMeasureRecordViewStatusEnum_expired;

  static Serializer<ConductProtectiveMeasureRecordViewStatusEnum>
  get serializer => _$conductProtectiveMeasureRecordViewStatusEnumSerializer;

  const ConductProtectiveMeasureRecordViewStatusEnum._(String name)
    : super(name);

  static BuiltSet<ConductProtectiveMeasureRecordViewStatusEnum> get values =>
      _$conductProtectiveMeasureRecordViewStatusEnumValues;
  static ConductProtectiveMeasureRecordViewStatusEnum valueOf(String name) =>
      _$conductProtectiveMeasureRecordViewStatusEnumValueOf(name);
}
