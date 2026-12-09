//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/security_incident_summary_view.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/security_incident_evidence_version_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'security_incident_evidence_read_view.g.dart';

/// SecurityIncidentEvidenceReadView
///
/// Properties:
/// * [incident]
/// * [readerRole]
/// * [current]
/// * [versions]
@BuiltValue()
abstract class SecurityIncidentEvidenceReadView
    implements
        Built<
          SecurityIncidentEvidenceReadView,
          SecurityIncidentEvidenceReadViewBuilder
        > {
  @BuiltValueField(wireName: r'incident')
  SecurityIncidentSummaryView get incident;

  @BuiltValueField(wireName: r'reader_role')
  SecurityIncidentEvidenceReadViewReaderRoleEnum get readerRole;
  // enum readerRoleEnum {  reporter,  handler,  reviewer,  };

  @BuiltValueField(wireName: r'current')
  SecurityIncidentEvidenceVersionView? get current;

  @BuiltValueField(wireName: r'versions')
  BuiltList<SecurityIncidentEvidenceVersionView> get versions;

  SecurityIncidentEvidenceReadView._();

  factory SecurityIncidentEvidenceReadView([
    void updates(SecurityIncidentEvidenceReadViewBuilder b),
  ]) = _$SecurityIncidentEvidenceReadView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SecurityIncidentEvidenceReadViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SecurityIncidentEvidenceReadView> get serializer =>
      _$SecurityIncidentEvidenceReadViewSerializer();
}

class _$SecurityIncidentEvidenceReadViewSerializer
    implements PrimitiveSerializer<SecurityIncidentEvidenceReadView> {
  @override
  final Iterable<Type> types = const [
    SecurityIncidentEvidenceReadView,
    _$SecurityIncidentEvidenceReadView,
  ];

  @override
  final String wireName = r'SecurityIncidentEvidenceReadView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SecurityIncidentEvidenceReadView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'incident';
    yield serializers.serialize(
      object.incident,
      specifiedType: const FullType(SecurityIncidentSummaryView),
    );
    yield r'reader_role';
    yield serializers.serialize(
      object.readerRole,
      specifiedType: const FullType(
        SecurityIncidentEvidenceReadViewReaderRoleEnum,
      ),
    );
    yield r'current';
    yield object.current == null
        ? null
        : serializers.serialize(
            object.current,
            specifiedType: const FullType.nullable(
              SecurityIncidentEvidenceVersionView,
            ),
          );
    yield r'versions';
    yield serializers.serialize(
      object.versions,
      specifiedType: const FullType(BuiltList, [
        FullType(SecurityIncidentEvidenceVersionView),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SecurityIncidentEvidenceReadView object, {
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
    required SecurityIncidentEvidenceReadViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'incident':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(SecurityIncidentSummaryView),
                  )
                  as SecurityIncidentSummaryView;
          result.incident.replace(valueDes);
          break;
        case r'reader_role':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      SecurityIncidentEvidenceReadViewReaderRoleEnum,
                    ),
                  )
                  as SecurityIncidentEvidenceReadViewReaderRoleEnum;
          result.readerRole = valueDes;
          break;
        case r'current':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      SecurityIncidentEvidenceVersionView,
                    ),
                  )
                  as SecurityIncidentEvidenceVersionView?;
          if (valueDes == null) continue;
          result.current.replace(valueDes);
          break;
        case r'versions':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(SecurityIncidentEvidenceVersionView),
                    ]),
                  )
                  as BuiltList<SecurityIncidentEvidenceVersionView>;
          result.versions.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SecurityIncidentEvidenceReadView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SecurityIncidentEvidenceReadViewBuilder();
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

class SecurityIncidentEvidenceReadViewReaderRoleEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'reporter')
  static const SecurityIncidentEvidenceReadViewReaderRoleEnum reporter =
      _$securityIncidentEvidenceReadViewReaderRoleEnum_reporter;
  @BuiltValueEnumConst(wireName: r'handler')
  static const SecurityIncidentEvidenceReadViewReaderRoleEnum handler =
      _$securityIncidentEvidenceReadViewReaderRoleEnum_handler;
  @BuiltValueEnumConst(wireName: r'reviewer')
  static const SecurityIncidentEvidenceReadViewReaderRoleEnum reviewer =
      _$securityIncidentEvidenceReadViewReaderRoleEnum_reviewer;

  static Serializer<SecurityIncidentEvidenceReadViewReaderRoleEnum>
  get serializer => _$securityIncidentEvidenceReadViewReaderRoleEnumSerializer;

  const SecurityIncidentEvidenceReadViewReaderRoleEnum._(String name)
    : super(name);

  static BuiltSet<SecurityIncidentEvidenceReadViewReaderRoleEnum> get values =>
      _$securityIncidentEvidenceReadViewReaderRoleEnumValues;
  static SecurityIncidentEvidenceReadViewReaderRoleEnum valueOf(String name) =>
      _$securityIncidentEvidenceReadViewReaderRoleEnumValueOf(name);
}
