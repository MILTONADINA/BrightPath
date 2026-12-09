//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'security_incident_actor_change_view.g.dart';

/// SecurityIncidentActorChangeView
///
/// Properties:
/// * [id]
/// * [incidentId]
/// * [principalId]
/// * [role]
/// * [effectiveFrom]
/// * [effectiveTo]
@BuiltValue()
abstract class SecurityIncidentActorChangeView
    implements
        Built<
          SecurityIncidentActorChangeView,
          SecurityIncidentActorChangeViewBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'incident_id')
  String get incidentId;

  @BuiltValueField(wireName: r'principal_id')
  String get principalId;

  @BuiltValueField(wireName: r'role')
  SecurityIncidentActorChangeViewRoleEnum get role;
  // enum roleEnum {  handler,  reviewer,  };

  @BuiltValueField(wireName: r'effective_from')
  DateTime get effectiveFrom;

  @BuiltValueField(wireName: r'effective_to')
  DateTime? get effectiveTo;

  SecurityIncidentActorChangeView._();

  factory SecurityIncidentActorChangeView([
    void updates(SecurityIncidentActorChangeViewBuilder b),
  ]) = _$SecurityIncidentActorChangeView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SecurityIncidentActorChangeViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SecurityIncidentActorChangeView> get serializer =>
      _$SecurityIncidentActorChangeViewSerializer();
}

class _$SecurityIncidentActorChangeViewSerializer
    implements PrimitiveSerializer<SecurityIncidentActorChangeView> {
  @override
  final Iterable<Type> types = const [
    SecurityIncidentActorChangeView,
    _$SecurityIncidentActorChangeView,
  ];

  @override
  final String wireName = r'SecurityIncidentActorChangeView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SecurityIncidentActorChangeView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'incident_id';
    yield serializers.serialize(
      object.incidentId,
      specifiedType: const FullType(String),
    );
    yield r'principal_id';
    yield serializers.serialize(
      object.principalId,
      specifiedType: const FullType(String),
    );
    yield r'role';
    yield serializers.serialize(
      object.role,
      specifiedType: const FullType(SecurityIncidentActorChangeViewRoleEnum),
    );
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(DateTime),
    );
    yield r'effective_to';
    yield object.effectiveTo == null
        ? null
        : serializers.serialize(
            object.effectiveTo,
            specifiedType: const FullType.nullable(DateTime),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    SecurityIncidentActorChangeView object, {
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
    required SecurityIncidentActorChangeViewBuilder result,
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
        case r'incident_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.incidentId = valueDes;
          break;
        case r'principal_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.principalId = valueDes;
          break;
        case r'role':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      SecurityIncidentActorChangeViewRoleEnum,
                    ),
                  )
                  as SecurityIncidentActorChangeViewRoleEnum;
          result.role = valueDes;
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
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.effectiveTo = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SecurityIncidentActorChangeView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SecurityIncidentActorChangeViewBuilder();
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

class SecurityIncidentActorChangeViewRoleEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'handler')
  static const SecurityIncidentActorChangeViewRoleEnum handler =
      _$securityIncidentActorChangeViewRoleEnum_handler;
  @BuiltValueEnumConst(wireName: r'reviewer')
  static const SecurityIncidentActorChangeViewRoleEnum reviewer =
      _$securityIncidentActorChangeViewRoleEnum_reviewer;

  static Serializer<SecurityIncidentActorChangeViewRoleEnum> get serializer =>
      _$securityIncidentActorChangeViewRoleEnumSerializer;

  const SecurityIncidentActorChangeViewRoleEnum._(String name) : super(name);

  static BuiltSet<SecurityIncidentActorChangeViewRoleEnum> get values =>
      _$securityIncidentActorChangeViewRoleEnumValues;
  static SecurityIncidentActorChangeViewRoleEnum valueOf(String name) =>
      _$securityIncidentActorChangeViewRoleEnumValueOf(name);
}
