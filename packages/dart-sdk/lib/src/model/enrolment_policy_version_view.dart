//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'enrolment_policy_version_view.g.dart';

/// EnrolmentPolicyVersionView
///
/// Properties:
/// * [id]
/// * [organizationId]
/// * [versionNo]
/// * [status]
/// * [prerequisiteKinds]
/// * [publishedAt]
/// * [createdAt]
@BuiltValue()
abstract class EnrolmentPolicyVersionView
    implements
        Built<EnrolmentPolicyVersionView, EnrolmentPolicyVersionViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'version_no')
  int get versionNo;

  @BuiltValueField(wireName: r'status')
  EnrolmentPolicyVersionViewStatusEnum get status;
  // enum statusEnum {  draft,  published,  superseded,  };

  @BuiltValueField(wireName: r'prerequisite_kinds')
  BuiltList<String> get prerequisiteKinds;

  @BuiltValueField(wireName: r'published_at')
  DateTime? get publishedAt;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  EnrolmentPolicyVersionView._();

  factory EnrolmentPolicyVersionView([
    void updates(EnrolmentPolicyVersionViewBuilder b),
  ]) = _$EnrolmentPolicyVersionView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EnrolmentPolicyVersionViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EnrolmentPolicyVersionView> get serializer =>
      _$EnrolmentPolicyVersionViewSerializer();
}

class _$EnrolmentPolicyVersionViewSerializer
    implements PrimitiveSerializer<EnrolmentPolicyVersionView> {
  @override
  final Iterable<Type> types = const [
    EnrolmentPolicyVersionView,
    _$EnrolmentPolicyVersionView,
  ];

  @override
  final String wireName = r'EnrolmentPolicyVersionView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EnrolmentPolicyVersionView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'version_no';
    yield serializers.serialize(
      object.versionNo,
      specifiedType: const FullType(int),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(EnrolmentPolicyVersionViewStatusEnum),
    );
    yield r'prerequisite_kinds';
    yield serializers.serialize(
      object.prerequisiteKinds,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'published_at';
    yield object.publishedAt == null
        ? null
        : serializers.serialize(
            object.publishedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EnrolmentPolicyVersionView object, {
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
    required EnrolmentPolicyVersionViewBuilder result,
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
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.versionNo = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      EnrolmentPolicyVersionViewStatusEnum,
                    ),
                  )
                  as EnrolmentPolicyVersionViewStatusEnum;
          result.status = valueDes;
          break;
        case r'prerequisite_kinds':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.prerequisiteKinds.replace(valueDes);
          break;
        case r'published_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.publishedAt = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EnrolmentPolicyVersionView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EnrolmentPolicyVersionViewBuilder();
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

class EnrolmentPolicyVersionViewStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'draft')
  static const EnrolmentPolicyVersionViewStatusEnum draft =
      _$enrolmentPolicyVersionViewStatusEnum_draft;
  @BuiltValueEnumConst(wireName: r'published')
  static const EnrolmentPolicyVersionViewStatusEnum published =
      _$enrolmentPolicyVersionViewStatusEnum_published;
  @BuiltValueEnumConst(wireName: r'superseded')
  static const EnrolmentPolicyVersionViewStatusEnum superseded =
      _$enrolmentPolicyVersionViewStatusEnum_superseded;

  static Serializer<EnrolmentPolicyVersionViewStatusEnum> get serializer =>
      _$enrolmentPolicyVersionViewStatusEnumSerializer;

  const EnrolmentPolicyVersionViewStatusEnum._(String name) : super(name);

  static BuiltSet<EnrolmentPolicyVersionViewStatusEnum> get values =>
      _$enrolmentPolicyVersionViewStatusEnumValues;
  static EnrolmentPolicyVersionViewStatusEnum valueOf(String name) =>
      _$enrolmentPolicyVersionViewStatusEnumValueOf(name);
}
