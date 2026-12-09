//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/employment_restoration_remedy_record_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'employment_restoration_view.g.dart';

/// EmploymentRestorationView
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [organizationId]
/// * [staffId]
/// * [appealId]
/// * [intentId]
/// * [restoredBy]
/// * [createdAt]
/// * [remedies]
@BuiltValue()
abstract class EmploymentRestorationView
    implements
        Built<EmploymentRestorationView, EmploymentRestorationViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'staff_id')
  String get staffId;

  @BuiltValueField(wireName: r'appeal_id')
  String get appealId;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'restored_by')
  String get restoredBy;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'remedies')
  BuiltList<EmploymentRestorationRemedyRecordDto> get remedies;

  EmploymentRestorationView._();

  factory EmploymentRestorationView([
    void updates(EmploymentRestorationViewBuilder b),
  ]) = _$EmploymentRestorationView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EmploymentRestorationViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmploymentRestorationView> get serializer =>
      _$EmploymentRestorationViewSerializer();
}

class _$EmploymentRestorationViewSerializer
    implements PrimitiveSerializer<EmploymentRestorationView> {
  @override
  final Iterable<Type> types = const [
    EmploymentRestorationView,
    _$EmploymentRestorationView,
  ];

  @override
  final String wireName = r'EmploymentRestorationView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmploymentRestorationView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'staff_id';
    yield serializers.serialize(
      object.staffId,
      specifiedType: const FullType(String),
    );
    yield r'appeal_id';
    yield serializers.serialize(
      object.appealId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'restored_by';
    yield serializers.serialize(
      object.restoredBy,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'remedies';
    yield serializers.serialize(
      object.remedies,
      specifiedType: const FullType(BuiltList, [
        FullType(EmploymentRestorationRemedyRecordDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EmploymentRestorationView object, {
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
    required EmploymentRestorationViewBuilder result,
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
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'staff_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.staffId = valueDes;
          break;
        case r'appeal_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.appealId = valueDes;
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
        case r'restored_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.restoredBy = valueDes;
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
        case r'remedies':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(EmploymentRestorationRemedyRecordDto),
                    ]),
                  )
                  as BuiltList<EmploymentRestorationRemedyRecordDto>;
          result.remedies.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EmploymentRestorationView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EmploymentRestorationViewBuilder();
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
