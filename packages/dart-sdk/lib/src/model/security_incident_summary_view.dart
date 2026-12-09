//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'security_incident_summary_view.g.dart';

/// SecurityIncidentSummaryView
///
/// Properties:
/// * [id]
/// * [incidentType]
/// * [severity]
/// * [title]
/// * [location]
/// * [occurredAt]
/// * [status]
/// * [retentionClass]
/// * [legalHold]
/// * [externalReports] - Always empty: recording contacts no authority
@BuiltValue()
abstract class SecurityIncidentSummaryView
    implements
        Built<SecurityIncidentSummaryView, SecurityIncidentSummaryViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'incident_type')
  String get incidentType;

  @BuiltValueField(wireName: r'severity')
  String get severity;

  @BuiltValueField(wireName: r'title')
  String get title;

  @BuiltValueField(wireName: r'location')
  String get location;

  @BuiltValueField(wireName: r'occurred_at')
  DateTime get occurredAt;

  @BuiltValueField(wireName: r'status')
  String get status;

  @BuiltValueField(wireName: r'retention_class')
  String? get retentionClass;

  @BuiltValueField(wireName: r'legal_hold')
  bool get legalHold;

  /// Always empty: recording contacts no authority
  @BuiltValueField(wireName: r'external_reports')
  BuiltList<String> get externalReports;

  SecurityIncidentSummaryView._();

  factory SecurityIncidentSummaryView([
    void updates(SecurityIncidentSummaryViewBuilder b),
  ]) = _$SecurityIncidentSummaryView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SecurityIncidentSummaryViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SecurityIncidentSummaryView> get serializer =>
      _$SecurityIncidentSummaryViewSerializer();
}

class _$SecurityIncidentSummaryViewSerializer
    implements PrimitiveSerializer<SecurityIncidentSummaryView> {
  @override
  final Iterable<Type> types = const [
    SecurityIncidentSummaryView,
    _$SecurityIncidentSummaryView,
  ];

  @override
  final String wireName = r'SecurityIncidentSummaryView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SecurityIncidentSummaryView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'incident_type';
    yield serializers.serialize(
      object.incidentType,
      specifiedType: const FullType(String),
    );
    yield r'severity';
    yield serializers.serialize(
      object.severity,
      specifiedType: const FullType(String),
    );
    yield r'title';
    yield serializers.serialize(
      object.title,
      specifiedType: const FullType(String),
    );
    yield r'location';
    yield serializers.serialize(
      object.location,
      specifiedType: const FullType(String),
    );
    yield r'occurred_at';
    yield serializers.serialize(
      object.occurredAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(String),
    );
    yield r'retention_class';
    yield object.retentionClass == null
        ? null
        : serializers.serialize(
            object.retentionClass,
            specifiedType: const FullType.nullable(String),
          );
    yield r'legal_hold';
    yield serializers.serialize(
      object.legalHold,
      specifiedType: const FullType(bool),
    );
    yield r'external_reports';
    yield serializers.serialize(
      object.externalReports,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SecurityIncidentSummaryView object, {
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
    required SecurityIncidentSummaryViewBuilder result,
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
        case r'incident_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.incidentType = valueDes;
          break;
        case r'severity':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.severity = valueDes;
          break;
        case r'title':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.title = valueDes;
          break;
        case r'location':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.location = valueDes;
          break;
        case r'occurred_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.occurredAt = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.status = valueDes;
          break;
        case r'retention_class':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.retentionClass = valueDes;
          break;
        case r'legal_hold':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.legalHold = valueDes;
          break;
        case r'external_reports':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.externalReports.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SecurityIncidentSummaryView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SecurityIncidentSummaryViewBuilder();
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
